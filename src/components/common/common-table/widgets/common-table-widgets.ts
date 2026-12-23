import { tableCellClasses } from "@mui/material/TableCell";
import { palette } from '../../../../theme/palette';

// Table header styling - aligned with Leads table column names (color, font)
export const heading = {
  [`&.${tableCellClasses.head}`]: {
    backgroundColor: palette.neutral['00'],
    color: palette.neutral['70'],
    cursor: "pointer",
    padding: "10px 18px",
    height: "auto",
    fontWeight: 600,
    fontSize: "13.5px",
    lineHeight: "1.2",
    borderBottom: `1px solid ${palette.outline.decorative as string}`,
  },
  // Regular table cell styling
  [`&.${tableCellClasses.body}`]: {
    padding: "8px 16px", // Reduced padding for smaller row height
    borderBottom: `1px solid ${palette.neutral['00'] as string}`, // Neutral/5 from Figma
    fontSize: "14px",
    lineHeight: "1.2",
    letterSpacing: "0.8%",
    color: palette.neutral['70'], // Neutral/80 from Figma
    // textAlign: "center", // Center align all table cell content
    verticalAlign: "middle", // Center align vertically
  },
};

export const tableCellCss = {
  "& .MuiTableCell-head": {
    backgroundColor: palette.neutral['00'],
    borderBottom: `1px solid ${palette.outline.decorative as string}`,
    color: palette.neutral['70'],
    padding: "12px 16px !important",
  },
  "& .MuiTableCell-body": {
    borderBottom: `1px solid ${palette.neutral['00'] as string}`, // Neutral/5
    padding: "8px 16px !important", // Reduced padding for smaller row height
    verticalAlign: "middle", // Center align vertically
  },
};
