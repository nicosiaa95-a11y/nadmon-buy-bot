//! Tax Engine su un token graduato: raccolta delle tasse e auto-liquidità sul pool Raydium.

use anchor_lang::prelude::Pubkey;
use jar_tax_engine::{accounts as acc, instruction as ins, state::*};
use litesvm::LiteSVM;
use solana_keypair::Keypair;
use solana_signer::Signer;

use crate::factory::*;
use crate::governance::read;
use crate::launchpad::*;
use crate::tax::{engine_vault_pda, tax_state_pda, withheld_authority_pda, TAX};
use crate::tokens::*;
use crate::vault::SYSTEM;
use crate::*;
use jar_launchpad::raydium::{AMM_CONFIG, CPMM_PROGRAM, NATIVE_MINT};

/// Lancio graduato su Raydium, con Tax Engine caricato e contabilità creata.
pub struct Grad {
    pub e: Lp,
    pub whale: Trader,
}

pub fn init_tax(svm: &mut LiteSVM, payer: &Keypair, mint: Pubkey) {
    let c = payer;
    let i = ix(
        TAX,
        acc::InitTaxState {
            payer: c.pubkey(),
            mint,
            record: record_pda(&mint),
            withheld_authority: withheld_authority_pda(),
            tax_state: tax_state_pda(&mint),
            engine_vault: engine_vault_pda(&mint),
            token_program: TOKEN_2022,
            system_program: SYSTEM,
        },
        ins::InitTaxState {},
    );
    send(svm, c, &[i], &[]).unwrap();
}

pub fn graduated(tax_bps: u16) -> Grad {
    let mut e = lp_ray(tax_bps);
    let c = e.creator.insecure_clone();
    init_tax(&mut e.svm, &c, e.mint);
    let whale = e.fill_curve();
    let anyone = funded(&mut e.svm);
    e.graduate(&anyone).unwrap();
    warp(&mut e.svm, 5);
    Grad { e, whale }
}

impl Grad {
    pub fn svm(&mut self) -> &mut LiteSVM {
        &mut self.e.svm
    }

    pub fn tax_state(&self) -> TaxState {
        read(&self.e.svm, &tax_state_pda(&self.e.mint))
    }

    pub fn engine_balance(&self) -> u64 {
        balance(&self.e.svm, &engine_vault_pda(&self.e.mint))
    }

    pub fn assert_solvent(&self) {
        let t = self.tax_state();
        assert!(self.engine_balance() >= t.buckets().unwrap());
    }

    /// Raccoglie e ripartisce le tasse trattenute sui conti indicati.
    pub fn collect(&mut self, accounts: &[Pubkey]) {
        let mint = self.e.mint;
        let h = ix_with_remaining(
            TAX,
            acc::Harvest {
                mint,
                token_program: TOKEN_2022,
            },
            ins::Harvest {},
            accounts
                .iter()
                .map(|a| AccountMeta::new(*a, false))
                .collect(),
        );
        let d = ix(
            TAX,
            acc::Distribute {
                mint,
                tax_state: tax_state_pda(&mint),
                withheld_authority: withheld_authority_pda(),
                engine_vault: engine_vault_pda(&mint),
                token_program: TOKEN_2022,
            },
            ins::Distribute {},
        );
        let c = self.e.creator.insecure_clone();
        send(&mut self.e.svm, &c, &[h, d], &[]).unwrap();
    }

    /// Tasse dell'acquisto della curva e della graduation (conto del compratore e vault del pool).
    pub fn collect_launch_taxes(&mut self) {
        let p = pool_addrs(&self.e.mint);
        let v = p.token_vault(&self.e.mint);
        let w = self.whale.acc;
        self.collect(&[w, v]);
    }

    pub fn add_liquidity_accounts(&self, caller: &Pubkey) -> acc::AddLiquidity {
        let mint = self.e.mint;
        let p = pool_addrs(&mint);
        let auth = withheld_authority_pda();
        acc::AddLiquidity {
            caller: *caller,
            mint,
            tax_state: tax_state_pda(&mint),
            withheld_authority: auth,
            engine_vault: engine_vault_pda(&mint),
            launch: launch_pda(&mint),
            pool_state: p.state,
            cpmm_program: CPMM_PROGRAM,
            amm_config: AMM_CONFIG,
            cpmm_authority: p.authority,
            token_0_vault: p.vault0,
            token_1_vault: p.vault1,
            observation: p.observation,
            lp_mint: p.lp_mint,
            wsol_mint: NATIVE_MINT,
            wsol_account: ata_of(&auth, &NATIVE_MINT, &TOKEN_CLASSIC),
            lp_account: ata_of(&auth, &p.lp_mint, &TOKEN_CLASSIC),
            pause: crate::governance::pause_pda(jar_common::constants::MODULE_TAX),
            token_program: TOKEN_CLASSIC,
            token_2022_program: TOKEN_2022,
            associated_token_program: ATA_PROGRAM,
            system_program: SYSTEM,
        }
    }

    pub fn add_liquidity_with(
        &mut self,
        caller: &Keypair,
        a: acc::AddLiquidity,
    ) -> Result<Vec<String>, String> {
        let i = ix(TAX, a, ins::AddLiquidity {});
        send(&mut self.e.svm, caller, &[compute_budget(600_000), i], &[])
    }

    pub fn add_liquidity(&mut self, caller: &Keypair) -> Result<Vec<String>, String> {
        let a = self.add_liquidity_accounts(&caller.pubkey());
        self.add_liquidity_with(caller, a)
    }

    pub fn lp_supply(&self) -> u64 {
        let p = pool_addrs(&self.e.mint);
        u64::from_le_bytes(
            self.e.svm.get_account(&p.lp_mint).unwrap().data[36..44]
                .try_into()
                .unwrap(),
        )
    }

    /// (riserva token, riserva WSOL) nei vault del pool.
    pub fn pool_reserves(&self) -> (u64, u64) {
        let p = pool_addrs(&self.e.mint);
        (
            balance(&self.e.svm, &p.token_vault(&self.e.mint)),
            balance(&self.e.svm, &p.wsol_vault()),
        )
    }

    /// `lp_supply` registrato nello stato del pool (LP bruciati compresi).
    pub fn pool_lp_supply(&self) -> u64 {
        let p = pool_addrs(&self.e.mint);
        let d = self.e.svm.get_account(&p.state).unwrap().data;
        u64::from_le_bytes(d[333..341].try_into().unwrap())
    }
}

// ---------------------------------------------------------------------------------------
// Buyback & burn JAR.

impl Grad {
    /// Lancia e gradua un secondo token nello stesso ambiente (es. il token JAR).
    pub fn graduate_another(&mut self, tax_bps: u16) -> (Pubkey, Trader) {
        let c = self.e.creator.insecure_clone();
        let m = create_with_launch(&mut self.e.svm, &c, launch_args(tax_bps)).unwrap();
        after_sniper_window(&mut self.e.svm);
        init_tax(&mut self.e.svm, &c, m);
        let original = self.e.mint;
        self.e.mint = m;
        let whale = self.e.fill_curve();
        let anyone = funded(&mut self.e.svm);
        self.e.graduate(&anyone).unwrap();
        self.e.mint = original;
        warp(&mut self.e.svm, 5);
        (m, whale)
    }

    pub fn queue_jar_mint(&mut self, jar: Pubkey) -> Result<u64, String> {
        let admin = self.e.gov.admin.insecure_clone();
        self.e.gov.queue(
            &mut self.e.svm,
            &admin,
            jar_governance::state::Change::SetJarMint { mint: jar },
        )
    }

    /// Esegue una modifica `SetJarMint` passando il `Launch` indicato.
    pub fn execute_jar_mint(&mut self, id: u64, launch: Pubkey) -> Result<Vec<String>, String> {
        use crate::governance::{change_pda, config_pda};
        let i = ix_with_remaining(
            jar_governance::ID,
            jar_governance::accounts::ExecuteChange {
                config: config_pda(),
                pending: change_pda(id),
                rent_receiver: self.e.gov.admin.pubkey(),
                pause: None,
            },
            jar_governance::instruction::ExecuteChange {},
            vec![AccountMeta::new_readonly(launch, false)],
        );
        let payer = funded(&mut self.e.svm);
        send(&mut self.e.svm, &payer, &[i], &[])
    }

    /// Fissa il token JAR con il timelock.
    pub fn set_jar_mint(&mut self, jar: Pubkey) {
        let id = self.queue_jar_mint(jar).unwrap();
        warp(&mut self.e.svm, self.e.gov.timelock);
        self.execute_jar_mint(id, launch_pda(&jar)).unwrap();
    }

    pub fn buyback_accounts(&self, caller: &Pubkey, jar: &Pubkey) -> acc::BuybackJar {
        use crate::governance::config_pda;
        let mint = self.e.mint;
        let p = pool_addrs(&mint);
        let pj = pool_addrs(jar);
        let auth = withheld_authority_pda();
        acc::BuybackJar {
            caller: *caller,
            mint,
            tax_state: tax_state_pda(&mint),
            withheld_authority: auth,
            engine_vault: engine_vault_pda(&mint),
            config: config_pda(),
            launch: launch_pda(&mint),
            pool_state: p.state,
            token_0_vault: p.vault0,
            token_1_vault: p.vault1,
            observation: p.observation,
            jar_mint: *jar,
            jar_launch: launch_pda(jar),
            jar_pool_state: pj.state,
            jar_vault_0: pj.vault0,
            jar_vault_1: pj.vault1,
            jar_observation: pj.observation,
            jar_engine_vault: engine_vault_pda(jar),
            wsol_mint: NATIVE_MINT,
            wsol_account: ata_of(&auth, &NATIVE_MINT, &TOKEN_CLASSIC),
            cpmm_program: CPMM_PROGRAM,
            amm_config: AMM_CONFIG,
            cpmm_authority: p.authority,
            pause: crate::governance::pause_pda(jar_common::constants::MODULE_TAX),
            token_program: TOKEN_CLASSIC,
            token_2022_program: TOKEN_2022,
            associated_token_program: ATA_PROGRAM,
            system_program: SYSTEM,
        }
    }

    pub fn buyback_with(
        &mut self,
        caller: &Keypair,
        a: acc::BuybackJar,
    ) -> Result<Vec<String>, String> {
        let i = ix(TAX, a, ins::BuybackJar {});
        send(&mut self.e.svm, caller, &[compute_budget(600_000), i], &[])
    }

    pub fn buyback(&mut self, caller: &Keypair, jar: &Pubkey) -> Result<Vec<String>, String> {
        let a = self.buyback_accounts(&caller.pubkey(), jar);
        self.buyback_with(caller, a)
    }

    pub fn tax_state_of(&self, mint: &Pubkey) -> TaxState {
        read(&self.e.svm, &tax_state_pda(mint))
    }

    pub fn burn_jar_share(&mut self, jar: &Pubkey) -> Result<Vec<String>, String> {
        use crate::governance::config_pda;
        let i = ix(
            TAX,
            acc::BurnJarShare {
                mint: *jar,
                config: config_pda(),
                tax_state: tax_state_pda(jar),
                withheld_authority: withheld_authority_pda(),
                engine_vault: engine_vault_pda(jar),
                token_program: TOKEN_2022,
            },
            ins::BurnJarShare {},
        );
        let payer = funded(&mut self.e.svm);
        send(&mut self.e.svm, &payer, &[i], &[])
    }

    /// Harvest + distribute per un mint qualsiasi.
    pub fn collect_for(&mut self, mint: Pubkey, accounts: &[Pubkey]) {
        let original = self.e.mint;
        self.e.mint = mint;
        self.collect(accounts);
        self.e.mint = original;
    }
}

// ---------------------------------------------------------------------------------------
// Buyback JAR con i SOL delle commissioni (ADR 0011).

impl Grad {
    pub fn sol_buyback_accounts(&self, caller: &Pubkey, jar: &Pubkey) -> acc::BuybackJarWithSol {
        use crate::governance::config_pda;
        let pj = pool_addrs(jar);
        let auth = withheld_authority_pda();
        acc::BuybackJarWithSol {
            caller: *caller,
            sol_buyback: sol_buyback_pda(),
            sol_treasury: sol_treasury_pda(),
            config: config_pda(),
            jar_mint: *jar,
            jar_launch: launch_pda(jar),
            jar_pool_state: pj.state,
            jar_vault_0: pj.vault0,
            jar_vault_1: pj.vault1,
            jar_observation: pj.observation,
            jar_engine_vault: engine_vault_pda(jar),
            withheld_authority: auth,
            wsol_mint: NATIVE_MINT,
            wsol_account: ata_of(&auth, &NATIVE_MINT, &TOKEN_CLASSIC),
            cpmm_program: CPMM_PROGRAM,
            amm_config: AMM_CONFIG,
            cpmm_authority: pj.authority,
            pause: crate::governance::pause_pda(jar_common::constants::MODULE_TAX),
            token_program: TOKEN_CLASSIC,
            token_2022_program: TOKEN_2022,
            associated_token_program: ATA_PROGRAM,
            system_program: SYSTEM,
        }
    }

    pub fn sol_buyback_with(
        &mut self,
        caller: &Keypair,
        a: acc::BuybackJarWithSol,
    ) -> Result<Vec<String>, String> {
        let i = ix(TAX, a, ins::BuybackJarWithSol {});
        send(&mut self.e.svm, caller, &[compute_budget(600_000), i], &[])
    }

    pub fn sol_buyback(&mut self, caller: &Keypair, jar: &Pubkey) -> Result<Vec<String>, String> {
        let a = self.sol_buyback_accounts(&caller.pubkey(), jar);
        self.sol_buyback_with(caller, a)
    }

    pub fn sol_buyback_state(&self) -> SolBuyback {
        read(&self.e.svm, &sol_buyback_pda())
    }

    /// SOL del tesoro sopra l'affitto.
    pub fn treasury_available(&self) -> u64 {
        let a = self.e.svm.get_account(&sol_treasury_pda()).unwrap();
        a.lamports - self.e.svm.minimum_balance_for_rent_exemption(0)
    }
}
