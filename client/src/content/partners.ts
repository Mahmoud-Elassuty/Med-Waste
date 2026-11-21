import { z } from 'zod';

const partnerSchema = z.object({
  name: z.string().min(1),
  logoUrl: z.string().optional(),
  url: z.string().optional(),
  approved: z.literal(true),
});
export type Partner = z.infer<typeof partnerSchema>;

const partnerContent: Partner[] = [];
export const partners: Partner[] = z.array(partnerSchema).parse(partnerContent);
