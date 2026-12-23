import { useState } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import { useImagePicker } from '../../../hooks/use-image-picker';
import { useObjectUrl, versionedPath } from '../../../hooks/use-object-url';
import { readPendingImage } from '../../../lib/pending-image';
import { palette } from '../../../theme/palette';
import { UserAvatar } from '../user-avatar/user-avatar';

/**
 * A profile picture that is also its own picker — the patient card in both
 * portals. Shows the stored photo (streamed behind auth from `path`, since
 * the bucket is private) or initials, with a camera badge; picking a file
 * previews it at once and hands the bytes to `onSave` as a `data:` URL.
 *
 * `version` is anything that changes when the photo does (the stored URL),
 * so a replaced picture is fetched again from the same route.
 */
export default function ProfilePhotoButton({
  firstName,
  lastName,
  path,
  version,
  size = 72,
  onSave,
}: {
  firstName: string;
  lastName: string;
  /** The API route that streams the photo; `null` when there is none yet. */
  path: string | null;
  version?: string;
  size?: number;
  onSave: (dataUrl: string) => Promise<unknown>;
}) {
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const wanted = path && !preview ? versionedPath(path, version) : null;
  const { url: stored, error: storedError } = useObjectUrl(wanted);

  const picker = useImagePicker((picked) => {
    setPreview(picked);
    setSaving(true);
    readPendingImage(picked, { maxEdge: 512 })
      .then(onSave)
      .then(() => setProblem(''))
      .catch(() => setProblem('Could not save the photo. Try again.'))
      .finally(() => {
        setSaving(false);
        setPreview('');
      });
  });
  const badge = Math.max(22, Math.round(size / 3));

  return (
    <Box sx={{ position: 'relative', flexShrink: 0, width: size, height: size }}>
      <UserAvatar firstName={firstName} lastName={lastName} size={size} variant="soft" src={preview || stored} loading={Boolean(wanted && !stored && !storedError)} />
      {picker.input}
      <Box
        component="button"
        type="button"
        aria-label="Change profile picture"
        data-no-print
        onClick={picker.open}
        disabled={saving}
        sx={{
          position: 'absolute',
          right: -2,
          bottom: -2,
          width: badge,
          height: badge,
          p: 0,
          display: 'grid',
          placeItems: 'center',
          borderRadius: '50%',
          border: `2px solid ${palette.solid.white}`,
          backgroundColor: palette.primary.main,
          color: palette.primary.contrastText,
          cursor: saving ? 'default' : 'pointer',
          '&:hover': { backgroundColor: palette.primary.dark },
        }}
      >
        {saving ? (
          <CircularProgress size={badge - 10} sx={{ color: palette.primary.contrastText }} />
        ) : (
          <PhotoCameraOutlinedIcon sx={{ fontSize: badge - 8 }} />
        )}
      </Box>
      {(picker.error || problem) && (
        <Typography role="alert" sx={{ position: 'absolute', top: '100%', left: 0, mt: 0.5, fontSize: 11, color: palette.negative.main, whiteSpace: 'nowrap' }}>
          {picker.error || problem}
        </Typography>
      )}
    </Box>
  );
}
