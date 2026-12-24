import { h, sheet, ui } from './ui.js';
ui.panels.creatore = { lato: 1, make: () => sheet('Il tuo personaggio', 'star', {}, h('p', '…')) };
ui.panels.vestiario = { lato: 1, make: () => sheet('Specchio', 'star', {}, h('p', '…')) };
