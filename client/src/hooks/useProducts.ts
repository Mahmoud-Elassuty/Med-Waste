import { useQuery } from '@tanstack/react-query';
import { getProducts } from '../lib/api';
import { queryKeys } from '../lib/queryKeys';
import { useLocale } from '../lib/i18n/LocaleProvider';
import { localizeProduct } from '../lib/i18n/localizeContent';

/** Loads the public catalog so waste-type recommendations can resolve their SKU list. */
export function useProducts(limit = 100) {
  const { locale } = useLocale();
  return useQuery({
    queryKey: queryKeys.public.products.catalog(limit),
    queryFn: () => getProducts({ limit }),
    select: (products) => products.map((product) => localizeProduct(product, locale)),
  });
}
