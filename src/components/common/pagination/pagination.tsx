import {
  Box,
  MenuItem,
  Pagination,
  PaginationItem,
  Select,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { palette } from '../../../theme/palette';
import { ChevronLeft, ChevronRight } from "@mui/icons-material";
import type { SxProps, Theme } from "@mui/material/styles";
import type { ChangeEvent } from "react";
import {
  paginatorQueryStyles,
  paginatorContainerStyles,
  paginationControlsStyles,
  paginationMainStyles,
  paginationItemStyles,
  navigationButtonStyles,
  recordsSelectStyles,
  entriesTextStyles,
  rowsPerPageContainerStyles,
  rowsPerPageLabelStyles,
} from "./pagination-styles";

export type PaginatorProps = {
  page: number;
  totalPages: number;
  totalRecord: number;
  onPageChange: (event: ChangeEvent<unknown> | null, page: number) => void;
  onRecordsPerPageChange?: (recordsPerPage: number) => void;
  defaultSize?: number;
  rowsPerPageOptions?: number[];
  /** Show the rows-per-page control when the result set is empty. */
  showWhenEmpty?: boolean;
};

const Paginator = (props: PaginatorProps) => {
  const { onPageChange, onRecordsPerPageChange, page, totalPages, totalRecord, showWhenEmpty = false } = props;
  // Every caller binds `defaultSize` to its own rows-per-page state, so it is
  // the size — the select below reports the change and the parent passes it back.
  const size = props.defaultSize || 10;
  // A size missing from the options renders the Select blank (KAN-1919), so it always joins them.
  const baseOptions = props.rowsPerPageOptions ?? [5, 10, 15, 20, 50, 100];
  const options = baseOptions.includes(size) ? baseOptions : [...baseOptions, size].sort((a, b) => a - b);

  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const startRecord = page * size + 1;
  const endRecord = Math.min((page + 1) * size, totalRecord);

  return (
    <>
      {(totalPages !== 0 || showWhenEmpty) && (
        // Paging is a screen control; a printout is the rows themselves.
        <Box sx={paginatorQueryStyles} data-no-print>
        <Box sx={paginatorContainerStyles}>
          <Box>
            <Typography sx={entriesTextStyles}>
              {totalRecord === 0 ? '0 Rows' : `${startRecord}-${endRecord} of ${totalRecord} Rows`}
            </Typography>
          </Box>
          <Box sx={paginationControlsStyles}>
            {onRecordsPerPageChange && (
              <Box sx={rowsPerPageContainerStyles}>
                <Typography sx={rowsPerPageLabelStyles}>
                  Rows per page:
                </Typography>
                <Select
                  size="small"
                  value={size}
                  aria-label="Rows per page"
                  onChange={(e) => {
                    onRecordsPerPageChange(+e.target.value);
                    onPageChange(null, 0);
                  }}
                  sx={recordsSelectStyles}
                  variant="standard"
                  disableUnderline
                  MenuProps={{
                    PaperProps: {
                      sx: {
                        mt: 0.5,
                        boxShadow: '0px 4px 12px rgba(0, 0, 0, 0.1)',
                        borderRadius: '8px',
                        '& .MuiMenuItem-root': {
                          fontSize: '14px !important',
                          lineHeight: '1.4 !important',
                          fontFamily: '"Inter", sans-serif',
                          fontWeight: 400,
                          color: palette.neutral['80'],
                          py: 1,
                          px: 2,
                          minHeight: 'auto',
                          '&.Mui-selected': {
                            backgroundColor: 'transparent',
                            fontWeight: 500,
                            '&:hover': {
                              backgroundColor: palette.neutral['00'],
                            },
                          },
                          '&:hover': {
                            backgroundColor: palette.neutral['00'],
                          },
                        },
                      },
                    },
                  }}
                >
                  {options.map((option) => (
                    <MenuItem key={option} value={option}>{option}</MenuItem>
                  ))}
                </Select>
              </Box>
            )}
            {totalPages > 0 && <Box sx={paginationMainStyles}>
              <Pagination
                page={page + 1}
                count={totalPages}
                variant="text"
                shape="rounded"
                siblingCount={isMobile ? 0 : 1}
                boundaryCount={isMobile ? 1 : 1}
                renderItem={(item) => (
                  <PaginationItem
                    // Sizing lives in the style objects above. It used to be
                    // re-declared here, after the spread, so the shared styles
                    // could never actually set it.
                    sx={
                      (item.type === "previous" || item.type === "next"
                        ? navigationButtonStyles
                        : paginationItemStyles) as SxProps<Theme>
                    }
                    components={{
                      previous: PreviousBtn,
                      next: NextBtn,
                    }}
                    {...item}
                  />
                )}
                onChange={(e, page) => onPageChange(e, +page - 1)}
              />
            </Box>}
          </Box>
        </Box>
        </Box>
      )}
    </>
  );
};

export default Paginator;

const chevronSx = {
  width: { xs: '16px', sm: '18px' },
  height: { xs: '16px', sm: '18px' },
  fill: palette.neutral['60'],
};

const PreviousBtn = () => <ChevronLeft sx={chevronSx} />;

const NextBtn = () => <ChevronRight sx={chevronSx} />;
