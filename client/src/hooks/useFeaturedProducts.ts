import { useQuery } from '@tanstack/react-query';
import { getProducts } from '../lib/api';
import { queryKeys } from '../lib/queryKeys';
import { useLocale } from '../lib/i18n/LocaleProvider';
import { localizeProduct } from '../lib/i18n/localizeContent';

export function useFeaturedProducts(limit = 3) {
  const { locale } = useLocale();
  return useQuery({
    queryKey: queryKeys.public.products.featured(limit),
    queryFn: () => getProducts({ featured: true, limit }),
    select: (products) => products.map((product) => localizeProduct(product, locale)),
  });
}
