import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cancelPickup, changePassword, chooseSubscription, createInquiry, createOrder, createGuestOrder, getCustomerManifests, getCustomerOrders, getCustomerPickups, getCurrentSubscription, getPickup, getProfile, getCustomerSettings, patchProfile, requestPickup } from '../lib/api';
import type { CreateGuestOrderInput, CreateOrderInput, RequestPickupInput } from '@medwaste/shared';
import { queryKeys } from '../lib/queryKeys';
import { usePackages } from './usePackages';
import { useLocale } from '../lib/i18n/LocaleProvider';
import { localizeOrder } from '../lib/i18n/localizeContent';

/** Customer-facing data hooks use the F2 API client and shared query keys. */
export function useProfile(enabled = true) {
  return useQuery({ queryKey: queryKeys.me.profile, queryFn: getProfile, enabled });
}

export function useSubscription(enabled = true) {
  return useQuery({ queryKey: queryKeys.me.subscription, queryFn: getCurrentSubscription, enabled });
}

export function useCustomerSettings() {
  return useQuery({ queryKey: queryKeys.me.settings, queryFn: getCustomerSettings });
}

export function usePickups() {
  return useQuery({ queryKey: queryKeys.me.pickups, queryFn: getCustomerPickups });
}

export function usePickup(id: string, enabled = true) {
  return useQuery({ queryKey: queryKeys.me.pickup(id), queryFn: () => getPickup(id), enabled: Boolean(id) && enabled });
}

export function useManifests() {
  return useQuery({ queryKey: queryKeys.me.manifests, queryFn: getCustomerManifests });
}

export function useOrders() {
  const { locale } = useLocale();
  return useQuery({ queryKey: queryKeys.me.orders, queryFn: getCustomerOrders, select: (orders) => orders.map((order) => localizeOrder(order, locale)) });
}

/** Plans share the already-centralized public catalog query and package DTO. */
export function usePlans() {
  return usePackages();
}

export function useChooseSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: chooseSubscription,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.me.subscription }),
  });
}

export function useCreateInquiry() {
  return useMutation({ mutationFn: createInquiry });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateOrderInput) => createOrder(input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.me.orders }),
        queryClient.invalidateQueries({ queryKey: queryKeys.public.products.catalog() }),
      ]);
    },
  });
}

export function useCreateGuestOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateGuestOrderInput) => createGuestOrder(input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.orders }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview }),
        queryClient.invalidateQueries({ queryKey: queryKeys.public.products.catalog() }),
      ]);
    },
  });
}

export function useRequestPickup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RequestPickupInput) => requestPickup(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.me.pickups }),
  });
}

export function useCancelPickup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => cancelPickup(id),
    onSuccess: (pickup) => {
      queryClient.setQueryData(queryKeys.me.pickup(pickup.id), pickup);
      return queryClient.invalidateQueries({ queryKey: queryKeys.me.pickups });
    },
  });
}

export function usePatchProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: patchProfile,
    onSuccess: (profile) => queryClient.setQueryData(queryKeys.me.profile, profile),
  });
}

export function useChangePassword() {
  return useMutation({ mutationFn: changePassword });
}
