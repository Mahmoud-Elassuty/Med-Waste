import { useQuery } from '@tanstack/react-query';
import { getProducts } from '../lib/api';
import { queryKeys } from '../lib/queryKeys';

/** Loads the public catalog so waste-type recommendations can resolve their SKU list. */
export function useProducts(limit = 100) {
  return useQuery({
    queryKey: queryKeys.public.products.catalog(limit),
    queryFn: () => getProducts({ limit }),
  });
}
