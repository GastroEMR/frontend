import { useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Box, IconButton, Tooltip, Typography } from '@mui/material';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import RuleOutlinedIcon from '@mui/icons-material/RuleOutlined';
import { palette } from '../../../../theme/palette';
import {
  IMPORT_FAILURE_REASONS,
  type ImportEntityGuide,
} from '../../constants/master-constants/master-import-constants';

export interface MasterImportGuideProps {
  guide: ImportEntityGuide;
}

const SectionHeading = ({ children }: { children: React.ReactNode }) => (
  <Typography sx={{ mt: 2, mb: 1, fontSize: 13, fontWeight: 600, color: palette.text.primary }}>
    {children}
  </Typography>
);

const Bullet = ({ children }: { children: React.ReactNode }) => (
  <Typography
    component="li"
    sx={{ fontSize: 12, lineHeight: 1.6, color: palette.text.secondary }}
  >
    {children}
  </Typography>
);

const GuideAccordion = ({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) => (
  <Accordion
    disableGutters
    elevation={0}
    sx={{
      border: `1px solid ${palette.neutral['10']}`,
      borderRadius: '8px !important',
      '&::before': { display: 'none' },
    }}
  >
    <AccordionSummary
      expandIcon={<ExpandMoreIcon sx={{ fontSize: 20 }} />}
      sx={{ minHeight: 48, '& .MuiAccordionSummary-content': { my: 1 } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        {icon}
        <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
          {title}
        </Typography>
      </Box>
    </AccordionSummary>
    {/* Capped and scrollable so an open section can't push the form off-screen. */}
    <AccordionDetails sx={{ maxHeight: 280, overflowY: 'auto', pt: 0 }}>
      {children}
    </AccordionDetails>
  </Accordion>
);

/**
 * Reference for the CSV import, split into two collapsed accordions: the guide
 * (headers and how to start) and the validation rules (per-field rules and
 * what gets a file rejected).
 */
export default function MasterImportGuide({ guide }: MasterImportGuideProps) {
  const [copied, setCopied] = useState(false);

  const headerRow = guide.headers.join(',');

  const copyHeaders = async () => {
    try {
      await navigator.clipboard.writeText(headerRow);
      setCopied(true);
      // Reverts on its own so the button does not sit permanently in a
      // "copied" state that no longer describes anything.
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be refused; the headers are on screen to be typed.
      setCopied(false);
    }
  };

  return (
    <Box sx={{ display: 'grid', gap: 1.5 }}>
      <GuideAccordion
        icon={<InfoOutlinedIcon sx={{ fontSize: 18, color: palette.informative['50'] }} />}
        title="Import Guide"
      >
        <SectionHeading>How to start</SectionHeading>
        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
          <Bullet>Download the CSV template and fill in your rows.</Bullet>
          <Bullet>Or copy the headers below and build the file yourself.</Bullet>
        </Box>

        <SectionHeading>CSV headers (case-sensitive)</SectionHeading>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'stretch',
            border: `1px solid ${palette.neutral['10']}`,
            borderRadius: '6px',
            overflow: 'hidden',
          }}
        >
          <Box sx={{ display: 'flex', flex: 1, minWidth: 0, overflowX: 'auto' }}>
            {guide.headers.map((header) => (
              <Box
                key={header}
                sx={{
                  px: 1.5,
                  py: 1,
                  fontSize: 12,
                  fontFamily: 'monospace',
                  whiteSpace: 'nowrap',
                  color: palette.text.primary,
                  backgroundColor: palette.neutral['05'],
                  borderRight: `1px solid ${palette.neutral['10']}`,
                }}
              >
                {header}
              </Box>
            ))}
          </Box>
          <Tooltip title={copied ? 'Copied' : 'Copy headers'}>
            <IconButton onClick={copyHeaders} sx={{ borderRadius: 0, px: 1 }} aria-label="Copy headers">
              <ContentCopyOutlinedIcon
                sx={{ fontSize: 16, color: copied ? palette.positive.main : palette.text.secondary }}
              />
            </IconButton>
          </Tooltip>
        </Box>
      </GuideAccordion>

      <GuideAccordion
        icon={<RuleOutlinedIcon sx={{ fontSize: 18, color: palette.informative['50'] }} />}
        title="Validation Rules"
      >
        <SectionHeading>Field rules</SectionHeading>
        {guide.fields.map((field) => (
          <Box key={field.name} sx={{ mb: 1.5 }}>
            <Typography sx={{ fontSize: 12.5, color: palette.text.primary }}>
              <Box component="span" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                {field.name}
              </Box>{' '}
              <Box component="span" sx={{ color: palette.text.secondary }}>
                ({field.required ? 'Required' : 'Optional'})
              </Box>
            </Typography>
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
              {field.rules.map((rule) => (
                <Bullet key={rule}>{rule}</Bullet>
              ))}
            </Box>
          </Box>
        ))}

        <SectionHeading>The file is rejected if</SectionHeading>
        <Box
          component="ul"
          sx={{
            m: 0,
            pl: 3,
            py: 1.5,
            pr: 1.5,
            borderRadius: '6px',
            backgroundColor: palette.negative['01'],
            border: `1px solid ${palette.negative['05']}`,
          }}
        >
          {IMPORT_FAILURE_REASONS.map((reason) => (
            <Typography
              key={reason}
              component="li"
              sx={{ fontSize: 12, lineHeight: 1.7, color: palette.negative.main }}
            >
              {reason}
            </Typography>
          ))}
        </Box>
      </GuideAccordion>
    </Box>
  );
}
