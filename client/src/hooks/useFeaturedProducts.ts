import { useQuery } from '@tanstack/react-query';
import { products } from '../content/products';
import { getProducts } from '../lib/api';
import { getDataSource } from './dataSource';

export function useFeaturedProducts(limit = 3) {
  const source = getDataSource();
  return useQuery({
    queryKey: ['public', 'products', 'featured', limit, source],
    queryFn: () => source === 'api' ? getProducts({ featured: true, limit }) : products.slice(0, limit),
  });
}
