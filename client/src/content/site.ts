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
  address: 'Egypt', // PLACEHOLDER: replace with the approved public address.
  phone: '+20 000 000 0000', // PLACEHOLDER: replace with an approved contact number.
  email: 'hello@example.com', // PLACEHOLDER: replace with an approved contact email.
  hours: 'Sat–Thu', // PLACEHOLDER: replace with confirmed working hours.
  socialUrls: {
    linkedin: '#', // PLACEHOLDER: replace with the approved LinkedIn URL.
    facebook: '#', // PLACEHOLDER: replace with the approved Facebook URL.
    whatsapp: '#', // PLACEHOLDER: replace with the approved WhatsApp URL.
  },
  license: undefined, // PLACEHOLDER: add the approved operator license or leave unset.
};

export const site: SiteContent = siteContentSchema.parse(siteData);
