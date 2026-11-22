import { productPublicDTOArraySchema, type ProductPublicDTO } from '@medwaste/shared';

// DEMO DATA
const productContent: ProductPublicDTO[] = [
  {
    sku: 'MW-DEMO-SHARP-001',
    name: '5L Yellow Biohazard Sharps Container',
    slug: 'sharps-container',
    category: 'containers',
    wasteTypes: ['sharps'],
    price: 185,
    stock: 25,
    images: [], // PLACEHOLDER: product photography needed.
    description: 'A rigid container for collecting sharps.',
  },
  {
    sku: 'MW-DEMO-BAG-001',
    name: 'Heavy-Duty Red Infectious Bags (50 pcs)',
    slug: 'red-infectious-waste-bags',
    category: 'bags',
    wasteTypes: ['infectious'],
    price: 320,
    stock: 25,
    images: [], // PLACEHOLDER: product photography needed.
    description: 'Bags for collecting infectious waste.',
  },
  {
    sku: 'MW-DEMO-LABEL-001',
    name: 'Autoclave Biohazard Warning Labels (500 pcs)',
    slug: 'waste-warning-labels',
    category: 'labels',
    wasteTypes: ['sharps', 'infectious'],
    price: 240,
    stock: 25,
    images: [], // PLACEHOLDER: product photography needed.
    description: 'Labels for identifying waste containers.',
  },
];

export const products: ProductPublicDTO[] = productPublicDTOArraySchema.parse(productContent);
