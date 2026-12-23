import { Box, Typography } from '@mui/material';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import { CustomButton } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import type { ImportBatch } from '../../../../sdk/schemas';
import { useDownloadImportErrors } from '../../hooks/master-hooks/master-use-download-import-errors';

export interface DownloadImportErrorsButtonProps {
  /** A FAIL batch — the button is meaningless on anything else. */
  batch: ImportBatch;
}

/** The drawer's explicit button; the table uses the Fail chip instead. */
export default function DownloadImportErrorsButton({ batch }: DownloadImportErrorsButtonProps) {
  const { download, isDownloading, error, label } = useDownloadImportErrors(batch);

  return (
    <Box>
      <CustomButton
        variant="outline"
        icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />}
        onClick={download}
        disabled={isDownloading}
      >
        {isDownloading ? 'Downloading…' : label}
      </CustomButton>
      {error && (
        <Typography sx={{ mt: 0.5, fontSize: 12, lineHeight: 1.4, color: palette.negative.main }}>
          {error}
        </Typography>
      )}
    </Box>
  );
}
