import { render } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { appTheme } from "./theme/muiTheme";

test("theme renders without crashing", () => {
  render(
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      <div>Meetify</div>
    </ThemeProvider>
  );
});
