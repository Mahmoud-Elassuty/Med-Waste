import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminCancelPickupInput, AdminMissPickupInput, AdminReschedulePickupInput, AdminSchedulePickupInput,
  Customer, Pickup,
} from '@medwaste/shared';
import {
  adminCancelPickup, createAdminPickupNote, getAdminCustomer, getAdminCustomerSubscription,
  collectPickup, completePickup, createAdminPickup, getAdminCustomers, getAdminManifests,
  getAdminPickup, getAdminPickupNotes, getAdminPickups, missPickup, reschedulePickup, schedulePickup,
} from '../lib/api';
import { queryKeys } from '../lib/queryKeys';
import type { CollectPickupInput, CreateAdminPickupInput } from '@medwaste/shared';

export function useAdminPickups() {
  return useQuery({ queryKey: queryKeys.admin.pickups, queryFn: getAdminPickups });
}

export function useAdminPickup(id: string) {
  return useQuery({ queryKey: queryKeys.admin.pickup(id), queryFn: () => getAdminPickup(id), enabled: Boolean(id) });
}

export function useAdminPickupNotes(id: string) {
  return useQuery({ queryKey: queryKeys.admin.pickupNotes(id), queryFn: () => getAdminPickupNotes(id), enabled: Boolean(id) });
}

export function useAdminCustomers() {
  return useQuery({ queryKey: queryKeys.admin.customers, queryFn: getAdminCustomers });
}

export function useAdminCustomerSubscriptions(customerIds: readonly string[]) {
  return useQuery({
    queryKey: queryKeys.admin.customerSubscriptions(customerIds),
    queryFn: async () => Promise.all(customerIds.map(async (id) => [id, await getAdminCustomerSubscription(id)] as const)),
    enabled: customerIds.length > 0,
  });
}

export function useAdminCustomer(id: string, enabled = true) {
  return useQuery({ queryKey: queryKeys.admin.customer(id), queryFn: () => getAdminCustomer(id), enabled: Boolean(id) && enabled });
}

export function useAdminCustomerSubscription(id: string, enabled = true) {
  return useQuery({ queryKey: ['admin', 'customers', id, 'subscription'], queryFn: () => getAdminCustomerSubscription(id), enabled: Boolean(id) && enabled });
}

export function useAdminManifests() {
  return useQuery({ queryKey: queryKeys.admin.manifests, queryFn: getAdminManifests });
}

function usePickupAction<TInput>(mutationFn: (id: string, input: TInput) => Promise<Pickup>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: TInput }) => mutationFn(id, input),
    onSuccess: (pickup) => {
      queryClient.setQueryData(queryKeys.admin.pickup(pickup.id), pickup);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.pickups }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.pickup(pickup.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.me.pickups }),
        queryClient.invalidateQueries({ queryKey: queryKeys.me.pickup(pickup.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.manifests }),
        queryClient.invalidateQueries({ queryKey: queryKeys.me.manifests }),
      ]);
    },
  });
}

export function useScheduleAdminPickup() {
  return usePickupAction((id, input: AdminSchedulePickupInput) => schedulePickup(id, input));
}

export function useMissAdminPickup() {
  return usePickupAction((id, input: AdminMissPickupInput) => missPickup(id, input));
}

export function useRescheduleAdminPickup() {
  return usePickupAction((id, input: AdminReschedulePickupInput) => reschedulePickup(id, input));
}

export function useCancelAdminPickup() {
  return usePickupAction((id, input: AdminCancelPickupInput) => adminCancelPickup(id, input));
}

export function useCollectAdminPickup() {
  return usePickupAction((id, input: CollectPickupInput) => collectPickup(id, input));
}

export function useCompleteAdminPickup() {
  return usePickupAction((id, input: { note?: string }) => completePickup(id, input.note));
}

export function useCreateAdminPickup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAdminPickupInput) => createAdminPickup(input),
    onSuccess: (pickup) => {
      queryClient.setQueryData(queryKeys.admin.pickup(pickup.id), pickup);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.pickups }),
        queryClient.invalidateQueries({ queryKey: queryKeys.me.pickups }),
        queryClient.invalidateQueries({ queryKey: queryKeys.me.pickup(pickup.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview }),
      ]);
    },
  });
}

export function useCreateAdminPickupNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) => createAdminPickupNote(id, { text }),
    onSuccess: (note) => queryClient.invalidateQueries({ queryKey: queryKeys.admin.pickupNotes(note.pickupId) }),
  });
}

export type { Customer };
