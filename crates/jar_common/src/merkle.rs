//! Albero di Merkle delle ricompense a snapshot (T19, T21).
//!
//! - Foglia: `sha256(0x00 ‖ mint ‖ epoch ‖ index ‖ wallet ‖ amount)` (interi little-endian).
//!   Lega la riga al token, al periodo e al wallet: una prova non vale per un altro
//!   wallet, un altro periodo o un altro token.
//! - Nodo: `sha256(0x01 ‖ min(a, b) ‖ max(a, b))`. I prefissi diversi impediscono di far
//!   passare un nodo interno per una foglia; l'ordinamento rende la prova una semplice
//!   lista di fratelli.
//! - Con un numero dispari di nodi l'ultimo sale di livello invariato.

use solana_sha256_hasher::hashv;

pub type Hash32 = [u8; 32];

pub const LEAF_PREFIX: u8 = 0;
pub const NODE_PREFIX: u8 = 1;
/// Profondità massima accettata on-chain (2^32 righe: ben oltre qualsiasi token).
pub const MAX_PROOF_LEN: usize = 32;

pub fn leaf(mint: &Hash32, epoch: u64, index: u64, wallet: &Hash32, amount: u64) -> Hash32 {
    hashv(&[
        &[LEAF_PREFIX],
        mint,
        &epoch.to_le_bytes(),
        &index.to_le_bytes(),
        wallet,
        &amount.to_le_bytes(),
    ])
    .to_bytes()
}

pub fn node(a: &Hash32, b: &Hash32) -> Hash32 {
    let (lo, hi) = if a <= b { (a, b) } else { (b, a) };
    hashv(&[&[NODE_PREFIX], lo, hi]).to_bytes()
}

/// Verifica che `leaf` appartenga all'albero con radice `root`.
pub fn verify(proof: &[Hash32], root: &Hash32, leaf: &Hash32) -> bool {
    if proof.len() > MAX_PROOF_LEN {
        return false;
    }
    let mut h = *leaf;
    for p in proof {
        h = node(&h, p);
    }
    h == *root
}

/// Radice delle foglie (nell'ordine dato). Albero vuoto: tutti zeri.
pub fn root(leaves: &[Hash32]) -> Hash32 {
    if leaves.is_empty() {
        return [0; 32];
    }
    let mut level = leaves.to_vec();
    while level.len() > 1 {
        level = next_level(&level);
    }
    level[0]
}

/// Prova per la foglia `index`.
pub fn proof(leaves: &[Hash32], mut index: usize) -> Vec<Hash32> {
    assert!(index < leaves.len(), "indice fuori dall'albero");
    let mut out = Vec::new();
    let mut level = leaves.to_vec();
    while level.len() > 1 {
        let sibling = index ^ 1;
        if sibling < level.len() {
            out.push(level[sibling]);
        }
        level = next_level(&level);
        index /= 2;
    }
    out
}

fn next_level(level: &[Hash32]) -> Vec<Hash32> {
    level
        .chunks(2)
        .map(|c| {
            if c.len() == 2 {
                node(&c[0], &c[1])
            } else {
                c[0]
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use proptest::prelude::*;

    fn leaves(n: usize) -> Vec<Hash32> {
        (0..n)
            .map(|i| leaf(&[7; 32], 0, i as u64, &[i as u8; 32], 100 + i as u64))
            .collect()
    }

    #[test]
    fn una_foglia() {
        let l = leaves(1);
        assert_eq!(root(&l), l[0]);
        assert!(proof(&l, 0).is_empty());
        assert!(verify(&[], &l[0], &l[0]));
    }

    #[test]
    fn foglia_e_nodo_non_si_confondono() {
        let l = leaves(2);
        let r = root(&l);
        // Il nodo interno non è una foglia valida e una foglia non è un nodo.
        assert_ne!(r, leaf(&[7; 32], 0, 0, &[0; 32], 100));
        assert!(!verify(&[], &r, &l[0]));
    }

    #[test]
    fn la_foglia_lega_tutti_i_campi() {
        let base = leaf(&[1; 32], 2, 3, &[4; 32], 5);
        assert_ne!(base, leaf(&[9; 32], 2, 3, &[4; 32], 5));
        assert_ne!(base, leaf(&[1; 32], 9, 3, &[4; 32], 5));
        assert_ne!(base, leaf(&[1; 32], 2, 9, &[4; 32], 5));
        assert_ne!(base, leaf(&[1; 32], 2, 3, &[9; 32], 5));
        assert_ne!(base, leaf(&[1; 32], 2, 3, &[4; 32], 9));
    }

    #[test]
    fn prova_troppo_lunga_rifiutata() {
        let l = leaves(1);
        assert!(!verify(&[[0; 32]; MAX_PROOF_LEN + 1], &l[0], &l[0]));
    }

    proptest! {
        /// Ogni foglia ha una prova valida; con un importo diverso la prova fallisce.
        #[test]
        fn prove_valide_e_non_falsificabili(n in 1usize..200, pick in any::<usize>(), delta in 1u64..1000) {
            let l = leaves(n);
            let r = root(&l);
            let i = pick % n;
            let p = proof(&l, i);
            prop_assert!(p.len() <= MAX_PROOF_LEN);
            prop_assert!(verify(&p, &r, &l[i]));
            let forged = leaf(&[7; 32], 0, i as u64, &[i as u8; 32], 100 + i as u64 + delta);
            prop_assert!(!verify(&p, &r, &forged));
            if n > 1 {
                let j = (i + 1) % n;
                prop_assert!(!verify(&p, &r, &l[j]) || l[j] == l[i]);
            }
        }
    }
}
