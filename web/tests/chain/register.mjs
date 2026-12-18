// Registra il resolver dei test: alias `@/` e import senza estensione del codice generato.
import { register } from 'node:module';
register('./loader.mjs', import.meta.url);
