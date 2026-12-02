import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateCustomerNotificationInput } from '@medwaste/shared';
import { createAdminCustomerNotification, getAdminCustomerNotifications, getCustomerNotifications, markCustomerNotificationRead } from '../lib/api';
import { queryKeys } from '../lib/queryKeys';

export function useAdminCustomerNotifications(customerId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.admin.customerNotifications(customerId),
    queryFn: () => getAdminCustomerNotifications(customerId),
    enabled: Boolean(customerId) && enabled,
  });
}

export function useSendCustomerNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ customerId, input }: { customerId: string; input: CreateCustomerNotificationInput }) => createAdminCustomerNotification(customerId, input),
    onSuccess: (notification) => queryClient.invalidateQueries({ queryKey: queryKeys.admin.customerNotifications(notification.customerId) }),
  });
}

export function useCustomerNotifications(enabled = true) {
  return useQuery({
    queryKey: queryKeys.me.notifications,
    queryFn: getCustomerNotifications,
    enabled,
    refetchInterval: enabled ? 30_000 : false,
    refetchOnWindowFocus: true,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markCustomerNotificationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.me.notifications }),
  });
}
