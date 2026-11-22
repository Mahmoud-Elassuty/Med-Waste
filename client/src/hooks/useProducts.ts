import { useQuery } from '@tanstack/react-query';
import { products } from '../content/products';
import { getProducts } from '../lib/api';
import { getDataSource } from './dataSource';

/** Loads the public catalog so waste-type recommendations can resolve their SKU list. */
export function useProducts(limit = 100) {
  const source = getDataSource();
  return useQuery({
    queryKey: ['public', 'products', 'catalog', limit, source],
    queryFn: () => source === 'api' ? getProducts({ limit }) : products.slice(0, limit),
  });
}
