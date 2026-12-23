import { Grid } from "@mui/material";
import * as React from "react";
import { useState } from "react";
// import { SEARCH } from "../../../../constant/constants";
import CustomInput from "../custom-input/custom-input";
import {
  btnContainer,
  // btnStyle,
  filterSearchBox,
} from "./widgets/custom-search-styles";

interface SearchFilterProps {
  textData: {
    placeholder: string;
    /** Label for the submit button that used to sit beside the box; unused. */
    btnTitle?: string;
  };
  onSearch?: (value: string) => void;
  /** The text the box opens with — a search kept in the URL survives a refresh. */
  initialValue?: string;
  /**
   * Width of the whole box. Takes a responsive object as well as a string, so a
   * page can say `{ xs: '100%', sm: '300px' }` and have the search fill the row
   * on a phone.
   */
  width?: string | Partial<Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', string | number>>;
  hasStartSearchIcon?: boolean;
  startSearchIconOnRight?: boolean;
}

const SearchFilter: React.FC<SearchFilterProps> = (props) => {
  const [inputValue, setInputValue] = useState(props.initialValue ?? "");

  /**
   * The submit button this used to have was removed, which left `onSearch`
   * declared but never called — every consumer got an inert search box. Filtering
   * now reports on each keystroke, which is also what a list with no submit
   * affordance implies to the user.
   */
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e?.target?.value || "";
    setInputValue(value);
    props.onSearch?.(value);
  };

  return (
    <>
      {/*
        The width is declared once at the top and passed straight down, rather
        than set on the input and left for three wrappers to hug. Hugging gives
        the same result for a fixed width but makes a percentage circular — the
        inner box asks its parent, whose width is the inner box — so `100%`
        collapsed to the input's intrinsic size and never filled a row.
      */}
      <Grid sx={{ width: props.width ?? "13rem", maxWidth: "100%" }}>
        <Grid container sx={{ ...btnContainer, width: "100%" }}>
          <Grid sx={{ ...filterSearchBox, width: "100%" }}>
            <Grid sx={{ width: "100%", minWidth: 0 }}>
              <CustomInput
                name="search"
                placeholder={props.textData.placeholder}
                onChange={handleInputChange}
                value={inputValue}
                bgWhite
                hasStartSearchIcon={props.hasStartSearchIcon}
                startSearchIconOnRight={props.startSearchIconOnRight}
              />
            </Grid>
            {/* <Grid>
              <Button
                variant={"contained"}
                onClick={handleSearch}
                sx={{ ...btnStyle }}
              >
                {SEARCH}
              </Button>
            </Grid> */}
          </Grid>
        </Grid>
      </Grid>
    </>
  );
};

export default SearchFilter;
