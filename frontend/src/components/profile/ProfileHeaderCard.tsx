import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Building2, Camera, Pencil, Trash2 } from 'lucide-react';
import type { User } from '../../context/AuthContext';
import { getInitials } from '../../utils/avatar';
import { EASE_OUT_EXPO } from '../../lib/motion';
import { Badge, Button } from '../ui';

interface ProfileHeaderCardProps {
  user: User | null;
  avatarUrl: string;
  onChangePhoto: () => void;
  onRemovePhoto: () => void;
  onEditProfile: () => void;
  onAddUsername: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  analyst: 'Analyst',
  user: 'Member',
};

/**
 * Compact identity banner card displaying real authenticated user details, role, workspace, and avatar controls.
 */
export const ProfileHeaderCard: React.FC<ProfileHeaderCardProps> = ({
  user,
  avatarUrl,
  onChangePhoto,
  onRemovePhoto,
  onEditProfile,
  onAddUsername,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const hasImage = Boolean(avatarUrl);
  const organizationLabel = user?.organization?.name || user?.company || '';
  const roleLabel = user?.role ? ROLE_LABELS[user.role] || user.role : 'Member';

  return (
    <motion.section
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={shouldReduceMotion ? { duration: 0.1 } : { duration: 0.24, ease: EASE_OUT_EXPO }}
      aria-label="Account identity summary"
      className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-card-light overflow-hidden"
    >
      {/* Subtle lavender-to-soft-blue cover */}
      <div
        aria-hidden="true"
        className="h-16 sm:h-20 w-full bg-gradient-to-r from-[#EDE9FE] via-[#E9EEFF] to-[#DBEAFE] border-b border-[#E2E8F0]/80"
      />

      <div className="px-5 sm:px-6 pb-5 sm:pb-6">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 sm:gap-5">
          {/* Left: Avatar + User Identity */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 min-w-0 flex-1">
            <motion.button
              type="button"
              onClick={onChangePhoto}
              whileHover={shouldReduceMotion ? undefined : { scale: 1.03 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              transition={{ duration: 0.16 }}
              aria-label="Change profile photo"
              title="Change profile photo"
              className="-mt-10 sm:-mt-11 relative group h-20 w-20 sm:h-24 sm:w-24 rounded-full overflow-hidden shrink-0 bg-[#FFFFFF] ring-4 ring-[#FFFFFF] border border-[#E2E8F0] shadow-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]"
            >
              {hasImage ? (
                <img
                  src={avatarUrl}
                  alt={user?.name || 'Profile photo'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-[#635BFF] to-[#8B5CF6] text-white flex items-center justify-center font-display font-bold text-xl sm:text-2xl select-none">
                  {getInitials(user?.name)}
                </div>
              )}
              <span className="absolute inset-0 bg-[#111827]/40 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 flex items-center justify-center text-white">
                <Camera className="h-5 w-5" />
              </span>
            </motion.button>

            <div className="min-w-0 flex-1 text-center sm:text-left space-y-1.5 pt-1 sm:pt-3">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#111827] leading-tight break-words max-w-full">
                  {user?.name || 'Account Holder'}
                </h2>

                <Badge variant="purple" size="sm" className="shrink-0">
                  {roleLabel}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-xs text-[#64748B]">
                {user?.username ? (
                  <span className="font-medium text-[#475569] break-all">
                    @{user.username}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onAddUsername}
                    className="inline-flex items-center gap-1 font-medium text-[#635BFF] hover:text-[#5249F5] transition-colors cursor-pointer focus:outline-none focus-visible:underline"
                  >
                    + Add a username
                  </button>
                )}

                {organizationLabel && (
                  <span className="inline-flex items-center gap-1 text-[#64748B] max-w-full truncate">
                    <span className="text-[#CBD5E1]" aria-hidden="true">
                      •
                    </span>
                    <Building2 className="h-3.5 w-3.5 text-[#64748B] shrink-0" />
                    <span className="truncate">{organizationLabel}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Properly aligned action controls */}
          <div className="flex flex-wrap items-center justify-center sm:justify-start xl:justify-end gap-2 shrink-0 xl:pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Camera className="h-3.5 w-3.5 text-[#635BFF]" />}
              onClick={onChangePhoto}
            >
              Change Photo
            </Button>
            {hasImage && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={<Trash2 className="h-3.5 w-3.5 text-[#E11D48]" />}
                onClick={onRemovePhoto}
                className="text-[#E11D48] hover:bg-[#FFE4E6]/60 hover:text-[#BE123C]"
              >
                Remove
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Pencil className="h-3.5 w-3.5" />}
              onClick={onEditProfile}
            >
              Edit Profile
            </Button>
          </div>
        </div>
      </div>
    </motion.section>
  );
};
