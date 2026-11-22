import { productPublicDTOArraySchema, type ProductPublicDTO, type WasteType } from '@medwaste/shared';

// DEMO DATA
// Prices and stock are illustrative catalog values and need confirmation before launch.
const productContent: ProductPublicDTO[] = [
  {
    sku: 'MW-DEMO-SHARP-001',
    name: 'Sharps Container, 5 L',
    slug: 'sharps-container',
    category: 'containers',
    wasteTypes: ['sharps'],
    price: 185,
    stock: 25,
    images: ['/products/unnamed (2).jpg'],
    description: 'Rigid 5 L container with a secure lid and fill line for needles, blades and broken glass.',
  },
  {
    sku: 'MW-DEMO-BAG-001',
    name: 'Infectious Waste Bags',
    slug: 'infectious-waste-bags',
    category: 'bags',
    wasteTypes: ['infectious'],
    price: 320,
    stock: 25,
    images: ['/products/unnamed (1).jpg'],
    description: 'Tear-resistant bags marked with the biohazard symbol for soiled dressings and disposable items.',
  },
  {
    sku: 'MW-DEMO-LABEL-001',
    name: 'Waste Stream Labels',
    slug: 'waste-stream-labels',
    category: 'labels',
    wasteTypes: ['infectious', 'sharps', 'pathological', 'pharmaceutical', 'chemical', 'general'],
    price: 240,
    stock: 25,
    images: ['/products/unnamed (4).jpg'],
    description: 'Self-adhesive labels for marking each waste stream on containers and bins.',
  },
  {
    sku: 'MW-DEMO-PATH-001',
    name: 'Pathological Specimen Container',
    slug: 'pathological-specimen-container',
    category: 'containers',
    wasteTypes: ['pathological'],
    price: 640,
    stock: 25,
    images: ['/products/unnamed (6).jpg'],
    description: 'Wide-mouth rigid container with a tight lid for tissues and specimens.',
  },
  {
    sku: 'MW-DEMO-PHARMA-001',
    name: 'Pharmaceutical Waste Bin',
    slug: 'pharmaceutical-waste-bin',
    category: 'containers',
    wasteTypes: ['pharmaceutical'],
    price: 410,
    stock: 25,
    images: ['/products/unnamed (5).jpg'],
    description: 'Lidded rigid bin with a lockable closure for expired and unused medicines.',
  },
  {
    sku: 'MW-DEMO-CHEM-001',
    name: 'Chemical Waste Container',
    slug: 'chemical-waste-container',
    category: 'containers',
    wasteTypes: ['chemical'],
    price: 520,
    stock: 25,
    images: ['/products/unnamed (7).jpg'],
    description: 'Screw-cap container made of chemically resistant plastic; check compatibility with its contents before use.',
  },
  {
    sku: 'MW-DEMO-GEN-001',
    name: 'General Waste Bags',
    slug: 'general-waste-bags',
    category: 'bags',
    wasteTypes: ['general'],
    price: 195,
    stock: 25,
    images: ['/products/unnamed (11).jpg'],
    description: 'Sturdy bags for non-hazardous waste.',
  },
];

export const products: ProductPublicDTO[] = productPublicDTOArraySchema.parse(productContent);

export function getProductsForWasteType(items: readonly ProductPublicDTO[], wasteType: WasteType): ProductPublicDTO[] {
  return items
    .filter((product) => product.wasteTypes.includes(wasteType))
    .sort((first, second) => Number(first.category === 'labels') - Number(second.category === 'labels'));
}
