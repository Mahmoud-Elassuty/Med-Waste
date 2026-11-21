import { productPublicDTOArraySchema, type ProductPublicDTO } from '@medwaste/shared';

// DEMO DATA
const productContent: ProductPublicDTO[] = [
  {
    sku: 'MW-DEMO-SHARP-001',
    name: 'Sharps container',
    slug: 'sharps-container',
    category: 'containers',
    wasteTypes: ['sharps'],
    price: 0, // PLACEHOLDER: price pending confirmation.
    stock: 0, // PLACEHOLDER: inventory not provided.
    images: [], // PLACEHOLDER: product photography needed.
    description: 'A rigid container for collecting sharps.',
  },
  {
    sku: 'MW-DEMO-BAG-001',
    name: 'Red infectious waste bags',
    slug: 'red-infectious-waste-bags',
    category: 'bags',
    wasteTypes: ['infectious'],
    price: 0, // PLACEHOLDER: price pending confirmation.
    stock: 0, // PLACEHOLDER: inventory not provided.
    images: [], // PLACEHOLDER: product photography needed.
    description: 'Bags for collecting infectious waste.',
  },
  {
    sku: 'MW-DEMO-LABEL-001',
    name: 'Waste warning labels',
    slug: 'waste-warning-labels',
    category: 'labels',
    wasteTypes: ['infectious', 'sharps', 'pathological', 'pharmaceutical', 'chemical'],
    price: 0, // PLACEHOLDER: price pending confirmation.
    stock: 0, // PLACEHOLDER: inventory not provided.
    images: [], // PLACEHOLDER: product photography needed.
    description: 'Labels for identifying waste containers.',
  },
];

export const products: ProductPublicDTO[] = productPublicDTOArraySchema.parse(productContent);
