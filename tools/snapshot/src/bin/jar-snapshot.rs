//! Uso: `jar-snapshot <dati.json> <risultato.json>`
//! Stampa radice, totale e hash dei dati da pubblicare on-chain.

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() != 3 {
        eprintln!("uso: jar-snapshot <dati.json> <risultato.json>");
        std::process::exit(2);
    }
    let raw = std::fs::read(&args[1]).unwrap_or_else(|e| {
        eprintln!("lettura di {}: {e}", args[1]);
        std::process::exit(1)
    });
    let out = jar_snapshot::compute_from_json(&raw).unwrap_or_else(|e| {
        eprintln!("snapshot rifiutato: {e}");
        std::process::exit(1)
    });
    let json = serde_json::to_string_pretty(&out).expect("serializzazione");
    std::fs::write(&args[2], json).unwrap_or_else(|e| {
        eprintln!("scrittura di {}: {e}", args[2]);
        std::process::exit(1)
    });
    println!("epoch:     {}", out.epoch);
    println!("righe:     {}", out.claims.len());
    println!("totale:    {}", out.total);
    println!("radice:    {}", out.root);
    println!("data_hash: {}", out.data_hash);
}
