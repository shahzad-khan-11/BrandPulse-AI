import { z } from 'zod';

export const createBrandSchema = z.object({
  name: z
    .string()
    .min(1, { message: 'Brand name is required' })
    .max(100, { message: 'Brand name cannot exceed 100 characters' })
    .trim(),
  keywords: z
    .array(z.string().trim().min(1))
    .optional(),
  industry: z.string().trim().max(80).optional(),
  website: z.string().trim().max(255).optional(),
  description: z.string().trim().max(500).optional(),
  country: z.string().trim().max(80).optional(),
  language: z.string().trim().max(40).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  region: z.string().trim().max(80).optional(),
  placeId: z.string().trim().max(200).optional(),
  placeName: z.string().trim().max(200).optional(),
  formattedAddress: z.string().trim().max(300).optional(),
  placeUrl: z.string().trim().max(400).optional(),
  placeLocation: z
    .object({
      lat: z.number().nullable().optional(),
      lng: z.number().nullable().optional(),
    })
    .optional(),
  businessScope: z.enum(['global_brand', 'local_business', 'unspecified']).optional(),
  isCompetitor: z.boolean().optional(),
  primaryBrand: z.string().trim().optional().nullable(),
});
