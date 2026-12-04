import type { PackageDTO, ProductPublicDTO, WasteTypeDTO, Order } from '@medwaste/shared';
import type { TeamMember } from '../../content/team';
import { arContent } from '../../content/arContent';
import type { Locale } from './index';

function content(key: string, fallback: string): string { return arContent[key] ?? fallback; }

export function localizeProduct(product: ProductPublicDTO, locale: Locale): ProductPublicDTO {
  if (locale !== 'ar') return product;
  return {
    ...product,
    name: content(`product.${product.sku}.name`, product.name),
    description: product.description ? content(`product.${product.sku}.description`, product.description) : undefined,
  };
}

export function localizePackage(plan: PackageDTO, locale: Locale): PackageDTO {
  if (locale !== 'ar') return plan;
  return {
    ...plan,
    name: content(`package.${plan.code}.name`, plan.name),
    audience: plan.audience ? content(`package.${plan.code}.audience`, plan.audience) : undefined,
    description: plan.description ? content(`package.${plan.code}.description`, plan.description) : undefined,
    features: plan.features?.map((feature, index) => content(`package.${plan.code}.feature${index}`, feature)),
  };
}

export function localizeWaste(waste: WasteTypeDTO, locale: Locale): WasteTypeDTO {
  if (locale !== 'ar') return waste;
  const prefix = `waste.${waste.key}.`;
  return {
    ...waste,
    name: content(`${prefix}name`, waste.name),
    containerLabel: content(`${prefix}containerLabel`, waste.containerLabel),
    description: content(`${prefix}description`, waste.description),
    handling: content(`${prefix}handling`, waste.handling),
    note: waste.note ? content(`${prefix}note`, waste.note) : undefined,
    goesHere: waste.goesHere?.map((item, index) => content(`${prefix}goesHere${index}`, item)),
    neverHere: waste.neverHere?.map((item, index) => content(`${prefix}neverHere${index}`, item)),
  };
}

export function localizeTeamMember(member: TeamMember, locale: Locale): TeamMember {
  if (locale !== 'ar') return member;
  return { ...member, bio: content(`team.${member.id}.bio`, member.bio) };
}

export function localizeAboutStory(key: string, english: string, locale: Locale): string {
  return locale === 'ar' ? content(`about.${key}`, english) : english;
}

export function localizeOrder(order: Order, locale: Locale): Order {
  if (locale !== 'ar') return order;
  return { ...order, items: order.items.map((item) => ({ ...item, name: content(`product.${item.sku}.name`, item.name) })) };
}
