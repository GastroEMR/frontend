import React from "react";
import { Box, Typography } from "@mui/material";
import { customLabelStyles } from "./custom-label-styles";

interface CustomFormLabelProps {
  label: string | React.ReactNode;
  isRequired?: boolean;
  style?: React.CSSProperties;
}

const CustomLabel = React.memo<CustomFormLabelProps>(
  ({ label, isRequired, style }) => {
    return (
      <Box sx={{ mb: 1, ...style }}>
        <Typography
          sx={{
            // Figma label spec (Inter 400, lh 133%, no letter-spacing), bumped
            // one step from 12px for readability on large screens.
            fontFamily: '"Inter", sans-serif',
            fontWeight: 400,
            fontSize: "13px",
            lineHeight: "133%",
            letterSpacing: 0,
            color: customLabelStyles.headerLabel.color,
          }}
        >
          {label} 
          {isRequired && <span style={customLabelStyles.required}>*</span>}
        </Typography>
      </Box>
    );
  },
);

CustomLabel.displayName = "CustomLabel";

export default CustomLabel;
