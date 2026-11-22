import { z } from 'zod';

const siteContentSchema = z.object({
  address: z.string(),
  phone: z.string(),
  email: z.string(),
  hours: z.string(),
  socialUrls: z.object({
    linkedin: z.string(),
    facebook: z.string(),
    whatsapp: z.string(),
  }),
  license: z.string().optional(),
});
export type SiteContent = z.infer<typeof siteContentSchema>;

const siteData: SiteContent = {
  address: '', // PLACEHOLDER: provide an approved public address.
  phone: '', // PLACEHOLDER: provide an approved contact number.
  email: '', // PLACEHOLDER: provide an approved contact email.
  hours: '', // PLACEHOLDER: provide confirmed working hours.
  socialUrls: {
    linkedin: '', // PLACEHOLDER: provide an approved LinkedIn URL.
    facebook: '', // PLACEHOLDER: provide an approved Facebook URL.
    whatsapp: '', // PLACEHOLDER: provide an approved WhatsApp URL.
  },
  license: undefined, // PLACEHOLDER: add the approved operator license or leave unset.
};

export const site: SiteContent = siteContentSchema.parse(siteData);
