import { useRef, useState } from 'react';
import { Box, ButtonBase, IconButton, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { apiFetchBlob } from '../../../../api/client';
import { AuthedImage, CustomButton, CustomDialog, MaterialSymbol } from '../../../../components/common';
import { objectUrlKey, versionedPath } from '../../../../hooks/use-object-url';
import { describeApiError } from '../../../../lib/api-error';
import { downloadBlob } from '../../../../lib/download';
import { ACCEPTED_IMAGE_TYPES, checkImageFile } from '../../../../lib/image-file';
import { getEncountersProcedureReportPhotosContentRetrieveUrl } from '../../../../sdk/encounters';
import type { ProcedurePhoto } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { MSG } from '../../constants/messages';
import { REPORT_PERMISSION } from '../../constants/permissions';
import { cardHeadSx, emptyBoxSx, helperSx, reportCardSx, reportH3Sx } from './report-form-styles';

/** The server's `ProcedurePhoto.MAX_PER_REPORT`. */
const MAX_PHOTOS = 30;
/** Thumbnails fetched at first; the rest wait for "Show all", so a full report does not open with 30 image requests. */
const FIRST_SHOWN = 12;

const photoLabel = (p: ProcedurePhoto) => p.caption || `Photo ${p.position}`;

interface ReportPhotosProps {
  encounterUuid: string;
  photos: readonly ProcedurePhoto[];
  readOnly: boolean;
  onAdd: (file: File, caption: string) => Promise<unknown>;
  onRemove: (uuid: string) => Promise<unknown>;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
}

/** Procedure Photos (reference): count, "Add Photos", the thumbnails. */
export default function ReportPhotos({ encounterUuid, photos, readOnly, onAdd, onRemove, onError, onSuccess }: ReportPhotosProps) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const queryClient = useQueryClient();
  /** Index into `photos`, so Previous / Next walk every photo, not just the thumbnails shown. Clamped: a delete can shrink the list under it. */
  const [previewAt, setPreviewAt] = useState<number | null>(null);
  const at = previewAt === null || photos.length === 0 ? null : Math.min(previewAt, photos.length - 1);
  const preview = at === null ? null : photos[at];
  const room = MAX_PHOTOS - photos.length;
  const shown = showAll ? photos : photos.slice(0, FIRST_SHOWN);
  const pathOf = (p: ProcedurePhoto) => versionedPath(getEncountersProcedureReportPhotosContentRetrieveUrl(encounterUuid, p.uuid), p.created_at);

  /** Same cache key `AuthedImage` fills, so a photo already on screen downloads without a second fetch. */
  const download = async (p: ProcedurePhoto) => {
    try {
      const path = pathOf(p);
      const blob = await queryClient.fetchQuery({ queryKey: objectUrlKey(path), queryFn: () => apiFetchBlob(path), staleTime: Infinity });
      downloadBlob(`${photoLabel(p)}.${p.content_type.split('/')[1] || 'jpg'}`, blob);
    } catch (e) {
      onError(describeApiError(e, 'Could not download the photo.'));
    }
  };

  /** Every picked file is tried on its own: a wrong one is named and skipped, the rest still upload. */
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    const refused: string[] = [];
    let added = 0;
    for (const file of Array.from(files).slice(0, room)) {
      const problem = checkImageFile(file);
      if (problem) { refused.push(`${file.name}: ${problem}`); continue; }
      try { await onAdd(file, file.name.replace(/\.[^.]+$/, '')); added += 1; } catch (e) { refused.push(`${file.name}: ${describeApiError(e, 'Could not upload the photo.')}`); }
    }
    setUploading(false);
    if (input.current) input.current.value = '';
    if (files.length > room) refused.push(`Only ${room} more photo${room === 1 ? '' : 's'} fit on this report.`);
    if (added) onSuccess(MSG.added(added === 1 ? 'Photo' : `${added} photos`));
    if (refused.length) onError(refused.join(' '));
  };

  return (
    <Box component="section" sx={reportCardSx}>
      <Box sx={cardHeadSx}>
        <Typography component="h3" sx={{ ...reportH3Sx, mb: 0 }}>Procedure Photos</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography sx={helperSx}>{photos.length}/{MAX_PHOTOS} photos</Typography>
          {!readOnly && (
            <>
              <input ref={input} type="file" multiple accept={ACCEPTED_IMAGE_TYPES} hidden onChange={(e) => void upload(e.target.files)} />
              <PermissionGate permission={REPORT_PERMISSION}>
                <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="image" size={16} />} loading={uploading} disabled={room <= 0} onClick={() => input.current?.click()}>
                  Add Photos
                </CustomButton>
              </PermissionGate>
            </>
          )}
        </Box>
      </Box>
      {photos.length === 0 ? (
        <Box sx={emptyBoxSx}>{readOnly ? 'No photos attached.' : 'No photos yet. Click "Add Photos" to attach procedure images.'}</Box>
      ) : (
        <>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            {shown.map((p, i) => (
              <Box key={p.uuid} sx={{ width: 140 }}>
                <ButtonBase aria-label={`Preview ${photoLabel(p)}`} onClick={() => setPreviewAt(i)} sx={{ display: 'block', borderRadius: '8px' }}>
                  <AuthedImage path={getEncountersProcedureReportPhotosContentRetrieveUrl(encounterUuid, p.uuid)} version={p.created_at} alt={photoLabel(p)} sx={{ width: 140, height: 105, objectFit: 'cover', borderRadius: '8px', border: `1px solid ${palette.neutral['10']}`, display: 'block' }} />
                </ButtonBase>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.5 }}>
                  <Typography sx={{ ...helperSx, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{photoLabel(p)}</Typography>
                  <IconButton size="small" aria-label={`Download ${photoLabel(p)}`} onClick={() => void download(p)}>
                    <MaterialSymbol name="download" size={18} />
                  </IconButton>
                  {!readOnly && (
                    <PermissionGate permission={REPORT_PERMISSION}>
                      <IconButton size="small" aria-label="Delete photo" onClick={() => void onRemove(p.uuid).then(() => onSuccess(MSG.deleted('Photo'))).catch((e) => onError(describeApiError(e, MSG.failedDelete('photo'))))}>
                        <MaterialSymbol name="delete" size={18} />
                      </IconButton>
                    </PermissionGate>
                  )}
                </Box>
              </Box>
            ))}
          </Box>
          {photos.length > FIRST_SHOWN && (
            <Box sx={{ mt: 1 }}>
              <CustomButton variant="text" size="sm" onClick={() => setShowAll(!showAll)}>
                {showAll ? 'Show fewer' : `Show all ${photos.length} photos`}
              </CustomButton>
            </Box>
          )}
        </>
      )}
      {preview && at !== null && (
        <CustomDialog
          title={`${photoLabel(preview)} (${at + 1} of ${photos.length})`}
          open
          onClose={() => setPreviewAt(null)}
          width="46rem"
          actions={
            <>
              <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="download" size={16} />} onClick={() => void download(preview)}>Download</CustomButton>
              <Box sx={{ flex: 1 }} />
              <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="chevron_left" size={16} />} disabled={at === 0} onClick={() => setPreviewAt(at - 1)}>Previous</CustomButton>
              <CustomButton variant="outline" size="sm" disabled={at === photos.length - 1} onClick={() => setPreviewAt(at + 1)}>Next ›</CustomButton>
            </>
          }
        >
          {/* Same path + version as the thumbnail, so the cached bytes are reused — no second fetch. */}
          <AuthedImage key={preview.uuid} path={getEncountersProcedureReportPhotosContentRetrieveUrl(encounterUuid, preview.uuid)} version={preview.created_at} alt={photoLabel(preview)} sx={{ display: 'block', width: '100%', maxHeight: '70vh', objectFit: 'contain' }} />
        </CustomDialog>
      )}
    </Box>
  );
}
