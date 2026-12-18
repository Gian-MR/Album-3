import { createPage, decoration, lettering, type Page } from './model'

const message = 'There’s somewhere else\nI want to take you.'
const paper: Page = {
  ...createPage('blank', 'Our Garden'),
  color: '#fff7e4',
  material: 'ivory',
  flower: { species: 'sunflower', motion: 'bloom', tint: '' },
}

// Reader-only endpapers stay out of drafts, gallery results and page numbers.
export const gardenNote: Page = {
  ...paper,
  items: [
    decoration('gypsophila', 240, 200, 400, 580, -22),
    decoration('tape', 385, 702, 250, 59, -12, '#dec797'),
    lettering('One more thing…', 140, 810, 620, 100, 68, 'Caveat', -4),
  ],
}
export const gardenInvitation: Page = {
  ...paper,
  id: 'garden-invitation',
  notes: message.replace('\n', ' ') + ' Tap the sunflower to visit Our Garden.',
  items: [
    lettering(message, 75, 112, 750, 210, 70, 'Caveat', -2),
    decoration('sunflower', 262, 343, 375, 500, 12),
    decoration('tape', 300, 749, 220, 52, -8, '#dac399'),
    lettering('Our Garden', 100, 859, 700, 114, 85, 'Parisienne'),
    lettering('Tap the sunflower', 115, 975, 670, 55, 31, 'Typewriter'),
  ],
}
