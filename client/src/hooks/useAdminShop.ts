import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AdminOrderActionInput, AdminProductInput, AdminProductPatchInput, OrderAction } from '@medwaste/shared';
import { actOnAdminOrder, createAdminProduct, deleteAdminProduct, getAdminOrder, getAdminProducts, updateAdminProduct } from '../lib/api';
import { queryKeys } from '../lib/queryKeys';

export function useAdminProducts() { return useQuery({ queryKey: queryKeys.admin.products, queryFn: getAdminProducts }); }
export function useAdminOrder(id: string) { return useQuery({ queryKey: queryKeys.admin.order(id), queryFn: () => getAdminOrder(id), enabled: Boolean(id) }); }

function useShopInvalidation() {
  const client = useQueryClient();
  return () => Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.admin.products }),
    client.invalidateQueries({ queryKey: queryKeys.admin.orders }),
    client.invalidateQueries({ queryKey: queryKeys.admin.overview }),
    client.invalidateQueries({ queryKey: queryKeys.me.orders }),
    client.invalidateQueries({ queryKey: ['public', 'products'] }),
  ]);
}
export function useSaveAdminProduct() {
  const invalidate = useShopInvalidation();
  return useMutation({ mutationFn: (value: { id: string; input: AdminProductPatchInput } | { id?: undefined; input: AdminProductInput }) => value.id === undefined ? createAdminProduct(value.input) : updateAdminProduct(value.id, value.input), onSuccess: invalidate });
}
export function useDeleteAdminProduct() {
  const invalidate = useShopInvalidation();
  return useMutation({ mutationFn: deleteAdminProduct, onSuccess: invalidate });
}
export function useAdminOrderAction() {
  const invalidate = useShopInvalidation();
  return useMutation({ mutationFn: ({ id, action, input }: { id: string; action: OrderAction; input: AdminOrderActionInput }) => actOnAdminOrder(id, action, input), onSuccess: invalidate });
}
