import { useQuery } from '@tanstack/react-query';
import { wasteTypes } from '../content/wasteTypes';
import { getWasteTypes } from '../lib/api';
import { getDataSource } from './dataSource';
import { useLocale } from '../lib/i18n/LocaleProvider';
import { localizeWaste } from '../lib/i18n/localizeContent';

export function useWasteTypes() {
  const { locale } = useLocale();
  const source = getDataSource();
  return useQuery({
    queryKey: ['public', 'waste-types', source],
    queryFn: () => source === 'api' ? getWasteTypes() : wasteTypes,
    select: (items) => items.map((item) => localizeWaste(item, locale)),
  });
}
