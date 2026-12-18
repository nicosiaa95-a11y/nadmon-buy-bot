use anchor_lang::prelude::*;
use jar_common::curve::Curve;

pub const LAUNCH_SEED: &[u8] = b"launch";
/// PDA di sistema (senza dati) di ogni lancio: custodisce i SOL della curva, possiede il
/// conto dei token della curva e firma la creazione del pool alla graduation.
pub const SIGNER_SEED: &[u8] = b"launch_signer";
/// Indirizzo del pool Raydium del lancio: una PDA di questo programma, quindi nessun altro
/// può creare quel pool prima della graduation (T14).
pub const POOL_SEED: &[u8] = b"pool";

/// Tesoro SOL del buyback JAR (ADR 0011): PDA di sistema `["sol_treasury"]` di
/// `jar_tax_engine`. Riceve la parte delle commissioni destinata al buyback.
pub const SOL_TREASURY_SEED: &[u8] = b"sol_treasury";
/// Indirizzo di `jar_tax_engine` (scritto qui per evitare una dipendenza circolare;
/// un test di integrazione verifica che coincida).
pub const TAX_ENGINE_ID: Pubkey = pubkey!("9w92FXrSk7cE6hTmfJzaZxKLdQRXXgXGyf5SYan4VuPm");

pub const STATUS_ACTIVE: u8 = 0;
/// Token della curva esauriti: compravendita ferma, in attesa della graduation.
pub const STATUS_COMPLETE: u8 = 1;
pub const STATUS_GRADUATED: u8 = 2;

/// Termine per la graduation: passato questo tempo da quando la curva si è esaurita senza
/// graduation, le vendite sulla curva si riaprono (nessuna autorità coinvolta).
pub const GRADUATION_GRACE: i64 = 7 * 86_400;

#[account]
#[derive(InitSpace)]
pub struct Launch {
    pub mint: Pubkey,
    pub creator: Pubkey,
    pub virtual_sol: u64,
    pub virtual_token: u64,
    pub real_sol: u64,
    pub real_token: u64,
    pub status: u8,
    pub created_at: i64,
    pub completed_at: i64,
    pub graduated_at: i64,
    pub pool: Pubkey,
    /// Commissioni del protocollo pagate da questo lancio (lamport).
    pub total_fees: u64,
    pub trades: u64,
    pub bump: u8,
    pub signer_bump: u8,
}

impl Launch {
    pub fn can_sell(&self, now: i64) -> bool {
        self.status == STATUS_ACTIVE
            || (self.status == STATUS_COMPLETE
                && now >= self.completed_at.saturating_add(GRADUATION_GRACE))
    }

    pub fn curve(&self) -> Curve {
        Curve {
            virtual_sol: self.virtual_sol,
            virtual_token: self.virtual_token,
            real_sol: self.real_sol,
            real_token: self.real_token,
        }
    }

    pub fn set_curve(&mut self, c: &Curve) {
        self.virtual_sol = c.virtual_sol;
        self.virtual_token = c.virtual_token;
        self.real_sol = c.real_sol;
        self.real_token = c.real_token;
    }
}
