import { createTheme } from "@mui/material/styles";

export const appTheme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: "#FF9839",
      dark: "#e07821",
      light: "#ffb366",
    },
    secondary: {
      main: "#1d3557",
    },
    background: {
      default: "#f0f4fa",
      paper: "#ffffff",
    },
    text: {
      primary: "#1a2332",
      secondary: "#5c6b7f",
    },
  },
  typography: {
    fontFamily:
      '"Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    h1: { fontWeight: 700, letterSpacing: "-0.03em" },
    h2: { fontWeight: 600, letterSpacing: "-0.02em" },
    h3: { fontWeight: 600 },
    button: { textTransform: "none", fontWeight: 600 },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          boxShadow: "none",
        },
        containedPrimary: {
          "&:hover": {
            boxShadow: "0 8px 20px rgba(255, 152, 57, 0.35)",
          },
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        variant: "outlined",
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
        },
      },
    },
  },
});
