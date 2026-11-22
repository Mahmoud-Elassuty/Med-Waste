import { packageDTOArraySchema, type PackageDTO } from '@medwaste/shared';

// Prices pending final approval
const packageContent: PackageDTO[] = [
  {
    code: 'basic',
    name: 'Basic',
    audience: 'Small Clinics',
    pickupsPerWeek: 1,
    includedKgPerMonth: 40,
    priceMonthly: 1450,
    overagePricePerKg: 25,
    extraPickupPrice: 350,
    description: 'A monthly plan with one scheduled pickup each week.',
    features: ['1 pickup per week', 'Up to 40 kg per month'],
    isPopular: false,
    sortOrder: 1,
    pickupWeekdays: [0],
  },
  {
    code: 'standard',
    name: 'Standard',
    audience: 'Growing Clinics',
    pickupsPerWeek: 2,
    includedKgPerMonth: 100,
    priceMonthly: 2800,
    overagePricePerKg: 25,
    extraPickupPrice: 350,
    description: 'A monthly plan with two scheduled pickups each week.',
    features: ['2 pickups per week', 'Up to 100 kg per month'],
    isPopular: true,
    sortOrder: 2,
    pickupWeekdays: [1, 4],
  },
  {
    code: 'premium',
    name: 'Premium',
    audience: 'Hospitals',
    pickupsPerWeek: 3,
    includedKgPerMonth: 250,
    priceMonthly: 5200,
    overagePricePerKg: 25,
    extraPickupPrice: 350,
    description: 'A monthly plan with three scheduled pickups each week.',
    features: ['3 pickups per week', 'Up to 250 kg per month'],
    isPopular: false,
    sortOrder: 3,
    pickupWeekdays: [2, 4, 6],
  },
];

export const packages: PackageDTO[] = packageDTOArraySchema.parse(packageContent);
