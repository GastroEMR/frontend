import { Box, Typography } from '@mui/material';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import { CustomButton } from '../custom-buttons';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import { palette } from '../../../theme/palette';
import { useImagePicker } from '../../../hooks/use-image-picker';
import AuthedImage from '../authed-image/authed-image';

const avatarImageSx = (size: number) => ({ width: size, height: size, borderRadius: '50%', objectFit: 'cover', display: 'block' }) as const;
import { MAX_IMAGE_LABEL } from '../../../lib/image-file';

export interface AvatarUploadProps {
  /** A data URL or a hosted URL. Empty means no picture yet. */
  value: string;
  onChange: (next: string) => void;
  label?: string;
  size?: number;
  /** Streams a STORED value behind auth (the bucket is private); a `blob:` preview shows as-is. */
  path?: string;
}

/**
 * Circular profile picture picker.
 *
 * The circle *is* the picker — click it to choose a file. There is no Upload
 * button beside it: that was two targets for one action, and the picture is the
 * one people reach for anyway.
 *
 * Empty, it is a person icon on a grey circle. Initials were the fallback
 * before, which is right in a list — they tell two colleagues apart — but this
 * is a form with the name in the boxes beside it, so they only ever repeated
 * what was already on screen, in the brand green, as if a picture were there.
 *
 * The file goes to the practice's bucket and the form is handed the URL — the
 * picture is not carried inside the record. The upload happens on pick rather
 * than on save, which is what lets you see the photo you chose before there is
 * anything to save it against.
 */
export default function AvatarUpload({
  value,
  onChange,
  label = 'Profile picture',
  size = 84,
  path,
}: AvatarUploadProps) {
  const picker = useImagePicker(onChange);
  const { error, setError } = picker;

  return (
    <Box>
      <Typography sx={{ mb: 1, fontSize: 13, fontWeight: 500, color: palette.text.primary }}>
        {label}
      </Typography>

      {/* A column, not a row. Beside the circle the hint had a sliver of
          space to wrap in — in the provider drawer this control sits in a
          narrow lane next to the name fields, and 'PNG, JPG or WEBP, up to
          5MB.' was being squeezed against the picture. Under it, it has the
          lane's full width. */}
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
        {/*
          The circle is the control. It used to be a picture with an Upload
          button beside it, which is two things to aim at for one action —
          and the picture is the one people go for, because it is the thing
          they want to change.
        */}
        <Box
          component="button"
          type="button"
                    onClick={picker.open}
          aria-label={value ? 'Change profile picture' : 'Add profile picture'}
          sx={{
            position: 'relative',
            flexShrink: 0,
            width: size,
            height: size,
            p: 0,
            border: 'none',
            borderRadius: '50%',
            background: 'none',
            cursor: 'pointer',
            // The whole target lights up on hover, so it reads as a button
            // rather than as a picture that happens to be clickable.
            '&:hover .avatar-upload-overlay': { opacity: 1 },
            '&:focus-visible': {
              outline: `2px solid ${palette.primary.main}`,
              outlineOffset: '2px',
            },
          }}
        >
          {value ? (
            <AuthedImage path={path} version={value} alt="" sx={avatarImageSx(size)} />
          ) : (
            <Box
              sx={{
                width: size,
                height: size,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: palette.neutral['05'],
                border: `1px solid ${palette.neutral['10']}`,
                color: palette.neutral['40'],
              }}
            >
              <PersonOutlineOutlinedIcon sx={{ fontSize: size * 0.5 }} />
            </Box>
          )}
          {/* The camera on hover, so the circle reads as a button rather
              than as a picture that happens to be clickable. */}
          <Box
            className="avatar-upload-overlay"
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '50%',
              color: palette.solid.white,
              backgroundColor: 'rgba(0, 0, 0, 0.45)',
              opacity: 0,
              transition: 'opacity 160ms ease',
            }}
          >
            <PhotoCameraOutlinedIcon sx={{ fontSize: 20 }} />
          </Box>
        </Box>

        <Box sx={{ minWidth: 0, maxWidth: '100%' }}>
          {/* Remove is the only button left: it is the one action the circle
              cannot express, since clicking it means "choose a picture". */}
          {value && (
            <CustomButton
              variant="text"
              size="sm"
              onClick={() => {
                onChange('');
                setError('');
              }}
            >
              Remove
            </CustomButton>
          )}

          <Typography
            sx={{
              mt: value ? 0.5 : 0,
              fontSize: 12,
              lineHeight: 1.5,
              color: error ? palette.negative.main : palette.text.secondary,
            }}
          >
            {error || `PNG, JPG or WEBP, up to ${MAX_IMAGE_LABEL}.`}
          </Typography>
        </Box>
      </Box>

      {picker.input}
    </Box>
  );
}
