---
name: professional-web3-design
description: Design professionale per prodotti crypto e Web3 - landing di token e protocolli, dApp, launchpad, dashboard DeFi, wallet connect, flussi di transazione, tokenomics, staking, swap, NFT, su Solana, Ethereum e altre chain. Usala quando si progetta o si rivede l'interfaccia di un progetto blockchain, per renderlo credibile, chiaro e sicuro senza toccare la logica on-chain.
---

# Professional Web3 Design

Nel Web3 l'estetica conta, ma la fiducia conta di più. Il design deve rendere chiaro cosa succede ai fondi dell'utente.

## 1. Confini (revisione estetica)

Durante una revisione puramente estetica **non modificare**: smart contract, programmi on-chain, logica di firma e invio transazioni, calcoli di prezzi/fee/quote, gestione chiavi e wallet, indirizzi, endpoint RPC, flussi di fondi. Lavora su markup, stili, testi e componenti di presentazione. Se un miglioramento visivo richiede di toccare quella logica, fermati e chiedi.

## 2. Dati reali, simulati e stime

Mantieni sempre distinguibili:
- **Dati reali on-chain/API**: con fonte e momento dell'aggiornamento ("aggiornato 12 s fa").
- **Dati simulati/demo**: etichetta visibile "Simulazione" o "Demo", stile diverso (es. bordo tratteggiato), mai mescolati a dati reali.
- **Stime**: con prefisso "≈" o "stima", e il metodo o le ipotesi accessibili.
Non inventare numeri (TVL, holder, APY, volumi) da mostrare come reali. Usa segnaposto chiaramente marcati.

## 3. Chiarezza delle transazioni

Prima di ogni firma mostra: azione in linguaggio semplice, importi in entrata/uscita con token e decimali corretti, fee di rete e di protocollo, slippage, destinatario/contratto (abbreviato + copia + link explorer), rete, cosa è reversibile e cosa no.
Stati da progettare tutti: non connesso, connessione, rete sbagliata, saldo insufficiente, in attesa di firma, inviata, confermata, fallita (con motivo e azione), annullata dall'utente.

## 4. Linguaggio visivo credibile

- Evita il kit crypto generico: gradienti viola-blu, glow ovunque, monete 3D clip-art, razzi, "to the moon".
- Numeri in carattere tabulare, allineati a destra, unità sempre visibili; indirizzi in mono abbreviati `7xKX…9fQ2`.
- Colori di stato coerenti e accessibili (successo, avviso, errore) distinti dai colori di brand.
- Gerarchia: un'azione primaria per schermata; azioni distruttive o irreversibili separate e confermate.
- Se il cliente ha uno stile illustrato/neon, mantienilo ma con qualità: materiali credibili, contrasto leggibile, coerenza con la mascotte.

## 5. Contenuti che creano fiducia

Contratti e audit con link, team o responsabili, tokenomics con grafico leggibile e totali che tornano al 100%, rischi dichiarati, documentazione, social ufficiali, avvertenze legali. Nessuna promessa di rendimento.

## 6. Verifica

Controlla negli screenshot ogni stato del flusso; testa con wallet non connesso; verifica che i dati demo siano etichettati; verifica la tastiera e il contrasto dei numeri.
