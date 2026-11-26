import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminCancelPickupInput, AdminMissPickupInput, AdminReschedulePickupInput, AdminSchedulePickupInput,
  AdminSubscriptionActivateInput, AdminSubscriptionCancelInput, AdminSubscriptionChangePackageInput,
  AdminSubscriptionExtendInput, CreateCustomerNoteInput, Customer, PatchProfileInput, Pickup,
} from '@medwaste/shared';
import {
  activateSubscription, adminCancelPickup, cancelAdminSubscription, changeAdminSubscriptionPackage,
  createAdminCustomerNote, createAdminPickupNote, createAdminInquiryNote, getAdminInquiryNotes, getAdminPackages, getAdminSettings, updateAdminAccount, updateAdminPackage, updateAdminSettings, updateInquiryStatus, expireSubscription, extendSubscription,
  getAdminCustomer, getAdminCustomerNotes, getAdminCustomerSubscription, getAdminCustomerSubscriptions, getAdminInquiries, getAdminOrders, getAdminOverview, updateAdminCustomer,
  collectPickup, completePickup, createAdminPickup, getAdminCustomers, getAdminManifests,
  getAdminPickup, getAdminPickupNotes, getAdminPickups, missPickup, reschedulePickup, schedulePickup,
} from '../lib/api';
import { queryKeys } from '../lib/queryKeys';
import type { CollectPickupInput, CreateAdminPickupInput } from '@medwaste/shared';

export function useAdminPickups() {
  return useQuery({ queryKey: queryKeys.admin.pickups, queryFn: getAdminPickups });
}

export function useAdminOverview(scenario: 'busy' | 'quiet' = 'busy') {
  return useQuery({
    queryKey: [...queryKeys.admin.overview, scenario],
    queryFn: () => getAdminOverview(scenario),
    refetchOnWindowFocus: true,
  });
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

export function useAdminCustomerSubscriptions() {
  return useQuery({ queryKey: queryKeys.admin.customerSubscriptions, queryFn: getAdminCustomerSubscriptions });
}

export function useAdminCustomer(id: string, enabled = true) {
  return useQuery({ queryKey: queryKeys.admin.customer(id), queryFn: () => getAdminCustomer(id), enabled: Boolean(id) && enabled });
}

export function useAdminCustomerSubscription(id: string, enabled = true) {
  return useQuery({ queryKey: queryKeys.admin.customerSubscription(id), queryFn: () => getAdminCustomerSubscription(id), enabled: Boolean(id) && enabled });
}

export function useAdminCustomerNotes(id: string, enabled = true) {
  return useQuery({ queryKey: queryKeys.admin.customerNotes(id), queryFn: () => getAdminCustomerNotes(id), enabled: Boolean(id) && enabled });
}

export function useAdminManifests() {
  return useQuery({ queryKey: queryKeys.admin.manifests, queryFn: getAdminManifests });
}

export function useAdminOrders() {
  return useQuery({ queryKey: queryKeys.admin.orders, queryFn: getAdminOrders });
}

export function useAdminInquiries() {
  return useQuery({ queryKey: queryKeys.admin.inquiries, queryFn: getAdminInquiries });
}

export function useAdminInquiryNotes(id: string) {
  return useQuery({ queryKey: queryKeys.admin.inquiryNotes(id), queryFn: () => getAdminInquiryNotes(id), enabled: Boolean(id) });
}

export function useSetAdminInquiryStatus() {
  const client = useQueryClient();
  return useMutation({ mutationFn: ({ id, status }: { id: string; status: 'new' | 'handled' }) => updateInquiryStatus(id, { status }), onSuccess: (inquiry) => Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.admin.inquiries }), client.invalidateQueries({ queryKey: queryKeys.admin.overview }),
    ...client.getQueryCache().findAll({ queryKey: queryKeys.admin.customers }).map(({ queryKey }) => client.invalidateQueries({ queryKey })),
  ]).then(() => inquiry) });
}

export function useCreateAdminInquiryNote() {
  const client = useQueryClient();
  return useMutation({ mutationFn: ({ id, text }: { id: string; text: string }) => createAdminInquiryNote(id, { text }), onSuccess: (note) => client.invalidateQueries({ queryKey: queryKeys.admin.inquiryNotes(note.inquiryId) }) });
}

export function useAdminPackages() { return useQuery({ queryKey: queryKeys.admin.packages, queryFn: getAdminPackages }); }

export function useUpdateAdminPackage() {
  const client = useQueryClient();
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: Parameters<typeof updateAdminPackage>[1] }) => updateAdminPackage(id, input), onSuccess: () => Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.admin.packages }), client.invalidateQueries({ queryKey: queryKeys.public.packages }),
    client.invalidateQueries({ queryKey: queryKeys.admin.customerSubscriptions }), client.invalidateQueries({ queryKey: queryKeys.admin.overview }),
    client.invalidateQueries({ queryKey: queryKeys.me.subscription }), client.invalidateQueries({ queryKey: queryKeys.me.pickups }),
  ]) });
}

export function useAdminSettings() { return useQuery({ queryKey: queryKeys.admin.settings, queryFn: getAdminSettings }); }
export function useUpdateAdminSettings() {
  const client = useQueryClient();
  return useMutation({ mutationFn: updateAdminSettings, onSuccess: (settings) => Promise.all([
    client.setQueryData(queryKeys.admin.settings, settings), client.invalidateQueries({ queryKey: queryKeys.admin.overview }),
    client.invalidateQueries({ queryKey: queryKeys.admin.products }), client.invalidateQueries({ queryKey: queryKeys.admin.customers }),
    client.invalidateQueries({ queryKey: queryKeys.admin.customerSubscriptions }), client.invalidateQueries({ queryKey: queryKeys.me.settings }),
  ]) });
}

export function useUpdateAdminAccount() {
  return useMutation({ mutationFn: updateAdminAccount });
}

function usePickupAction<TInput>(mutationFn: (id: string, input: TInput) => Promise<Pickup>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: TInput }) => mutationFn(id, input),
    onSuccess: (pickup) => {
      queryClient.setQueryData(queryKeys.admin.pickup(pickup.id), pickup);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.pickups }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview }),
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

export function useCreateAdminCustomerNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: CreateCustomerNoteInput }) => createAdminCustomerNote(id, input),
    onSuccess: (note) => queryClient.invalidateQueries({ queryKey: queryKeys.admin.customerNotes(note.customerId) }),
  });
}

function useAdminCustomerMutation<TInput>(mutationFn: (customerId: string, input: TInput) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ customerId, input }: { customerId: string; input: TInput }) => mutationFn(customerId, input),
    onSuccess: (_result, { customerId }) => Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview }),
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.customers }),
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.customerSubscriptions }),
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.customer(customerId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.customerSubscription(customerId) }),
      queryClient.invalidateQueries({ queryKey: ['me'] }),
    ]),
  });
}

export function useActivateAdminSubscription() {
  return useAdminCustomerMutation((customerId: string, input: AdminSubscriptionActivateInput) => activateSubscription(customerId, input));
}

export function useExpireAdminSubscription() {
  return useAdminCustomerMutation((customerId: string) => expireSubscription(customerId));
}

export function useExtendAdminSubscription() {
  return useAdminCustomerMutation((customerId: string, input: AdminSubscriptionExtendInput) => extendSubscription(customerId, input));
}

export function useChangeAdminSubscriptionPackage() {
  return useAdminCustomerMutation((customerId: string, input: AdminSubscriptionChangePackageInput) => changeAdminSubscriptionPackage(customerId, input));
}

export function useCancelAdminSubscription() {
  return useAdminCustomerMutation((customerId: string, input: AdminSubscriptionCancelInput) => cancelAdminSubscription(customerId, input));
}

export function useUpdateAdminCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: PatchProfileInput }) => updateAdminCustomer(id, input),
    onSuccess: (customer) => Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.customers }),
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.customer(customer.id) }),
      queryClient.invalidateQueries({ queryKey: ['me'] }),
    ]),
  });
}

export type { Customer };
