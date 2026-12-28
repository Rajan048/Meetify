// import * as React from "react";
// import Avatar from "@mui/material/Avatar";
// import Button from "@mui/material/Button";
// import CssBaseline from "@mui/material/CssBaseline";
// import TextField from "@mui/material/TextField";
// import FormControlLabel from "@mui/material/FormControlLabel";
// import Checkbox from "@mui/material/Checkbox";
// import Link from "@mui/material/Link";
// import Paper from "@mui/material/Paper";
// import Box from "@mui/material/Box";
// import Grid from "@mui/material/Grid";
// import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
// import Typography from "@mui/material/Typography";
// import { createTheme, ThemeProvider } from "@mui/material/styles";
// import { AuthContext } from "../contexts/AuthContext";
// import { Snackbar } from "@mui/material";

// // TODO remove, this demo shouldn't need to reset the theme.

// const defaultTheme = createTheme();

// export default function Authentication() {
//   const [username, setUsername] = React.useState();
//   const [password, setPassword] = React.useState();
//   const [name, setName] = React.useState();
//   const [error, setError] = React.useState();
//   const [message, setMessage] = React.useState();

//   const [formState, setFormState] = React.useState(0);

//   const [open, setOpen] = React.useState(false);

//   const { handleRegister, handleLogin } = React.useContext(AuthContext);

//   let handleAuth = async () => {
//     try {
//       if (formState === 0) {
//         let result = await handleLogin(username, password);
//       }
//       if (formState === 1) {
//         let result = await handleRegister(name, username, password);
//         console.log(result);
//         setUsername("");
//         setMessage(result);
//         setOpen(true);
//         setError("");
//         setFormState(0);
//         setPassword("");
//       }
//     } catch (err) {
//       console.log(err);
//       let message = err.response.data.message;
//       setError(message);
//     }
//   };

//   return (
//     <ThemeProvider theme={defaultTheme}>
//       <Grid container component="main" sx={{ height: "100vh" }}>
//         <CssBaseline />
//         <Grid
//           item
//           // xs={false}
//           sm={4}
//           md={7}
//           sx={{
//             backgroundImage: 'url(https://images.unsplash.com/photo-1765476608471-c30c09564def?q=80&w=2069&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D)',
//             backgroundRepeat: 'no-repeat',
//             backgroundColor: (t) =>
//               t.palette.mode === 'light' ? t.palette.grey[50] : t.palette.grey[900],
//             backgroundSize: 'cover',
//             backgroundPosition: 'center',
//           }}
          
//         />

//         <Grid item xs={12} sm={8} md={5} component={Paper} elevation={6} square>
//           <Box
//             sx={{
//               my: 8,
//               mx: 4,
//               display: "flex",
//               flexDirection: "column",
//               alignItems: "center",
//             }}
//           >
//             <Avatar sx={{ m: 1, bgcolor: "secondary.main" }}>
//               <LockOutlinedIcon />
//             </Avatar>

//             <div>
//               <Button
//                 variant={formState === 0 ? "contained" : ""}
//                 onClick={() => {
//                   setFormState(0);
//                 }}
//               >
//                 Sign In
//               </Button>
//               <Button
//                 variant={formState === 1 ? "contained" : ""}
//                 onClick={() => {
//                   setFormState(1);
//                 }}
//               >
//                 Sign Up
//               </Button>
//             </div>

//             <Box component="form" noValidate sx={{ mt: 1 }}>
//               {formState === 1 ? (
//                 <TextField
//                   margin="normal"
//                   required
//                   fullWidth
//                   id="username"
//                   label="Full Name"
//                   name="username"
//                   value={name}
//                   autoFocus
//                   onChange={(e) => setName(e.target.value)}
//                 />
//               ) : (
//                 <></>
//               )}

//               <TextField
//                 margin="normal"
//                 required
//                 fullWidth
//                 id="username"
//                 label="Username"
//                 name="username"
//                 value={username}
//                 autoFocus
//                 onChange={(e) => setUsername(e.target.value)}
//               />
//               <TextField
//                 margin="normal"
//                 required
//                 fullWidth
//                 name="password"
//                 label="Password"
//                 value={password}
//                 type="password"
//                 onChange={(e) => setPassword(e.target.value)}
//                 id="password"
//               />

//               <p style={{ color: "red" }}>{error}</p>

//               <Button
//                 type="button"
//                 fullWidth
//                 variant="contained"
//                 sx={{ mt: 3, mb: 2 }}
//                 onClick={handleAuth}
//               >
//                 {formState === 0 ? "Login " : "Register"}
//               </Button>
//             </Box>
//           </Box>
//         </Grid>
//       </Grid>

//       <Snackbar open={open} autoHideDuration={4000} message={message} />
//     </ThemeProvider>
//   );
// }


import * as React from "react";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Paper from "@mui/material/Paper";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import Typography from "@mui/material/Typography";
import Snackbar from "@mui/material/Snackbar";
import { Link, useLocation } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { AuthContext } from "../contexts/AuthContext";

export default function Authentication() {
  // Controlled Inputs
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState("");
  const [message, setMessage] = React.useState("");

  const [formState, setFormState] = React.useState(0);
  const [open, setOpen] = React.useState(false);

  const { handleRegister, handleLogin } = React.useContext(AuthContext);
  const location = useLocation();

  const wallpapers = [
    "https://images.unsplash.com/photo-1765476608471-c30c09564def?q=80&w=2069&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    "https://images.unsplash.com/photo-1761857570544-83c168b5455b?q=80&w=2013&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    "https://images.unsplash.com/photo-1765126110664-34cbf8f1cd46?q=80&w=1976&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    "https://images.unsplash.com/photo-1765047625382-36c20fab312b?q=80&w=1941&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  ];

  const [bgIndex, setBgIndex] = React.useState(0);

  // Auto change every 15 seconds
  React.useEffect(() => {
    const interval = setInterval(() => {
      setBgIndex((prev) => (prev + 1) % wallpapers.length);
    }, 15000);

    return () => clearInterval(interval);
  }, [wallpapers.length]);

  // Auth Handler
  const handleAuth = async () => {
    try {
      if (formState === 0) {
        await handleLogin(username, password, location.state?.from || "/");
      } else {
        const result = await handleRegister(name, username, password, email);
        setMessage(result);
        setOpen(true);
        setUsername("");
        setPassword("");
        setName("");
        setEmail("");
        setError("");
        setFormState(0);
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Something went wrong");
    }
  };

  const handleFormKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAuth();
    }
  };

  return (
    <>
      <Grid container sx={{ minHeight: "100vh" }}>
        <Grid
          size={{ xs: 12, sm: 6, md: 7 }}
          sx={{
            backgroundImage: `linear-gradient(160deg, rgba(15, 23, 42, 0.72), rgba(37, 99, 235, 0.35)), url(${wallpapers[bgIndex]})`,
            backgroundColor: "#0F172A",
            backgroundRepeat: "no-repeat",
            backgroundSize: "cover",
            backgroundPosition: "center",
            transition: "background-image 1.2s ease-in-out",
            minHeight: { xs: 180, sm: "auto" },
          }}
        />

        <Grid
          size={{ xs: 12, sm: 6, md: 5 }}
          component={Paper}
          square
          elevation={0}
          sx={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            borderTop: { xs: "1px solid", sm: "none" },
            borderLeft: { sm: "1px solid" },
            borderColor: "divider",
            background: (t) =>
              t.palette.mode === "light"
                ? "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)"
                : t.palette.background.paper,
          }}
        >
          <Box
            sx={{
              py: { xs: 4, sm: 6 },
              px: { xs: 2.5, sm: 5 },
              display: "flex",
              flexDirection: "column",
              alignItems: "stretch",
              maxWidth: 420,
              mx: "auto",
              width: "100%",
            }}
          >
            <Box
              component={Link}
              to="/"
              aria-label="Meetify Home"
              sx={{ display: "inline-flex", alignSelf: "flex-start", alignItems: "center", mb: 1.5 }}
            >
              <Box
                component="img"
                src="/brand.svg"
                alt="Meetify"
                sx={{ height: { xs: 34, sm: 40 }, width: "auto", display: "block" }}
              />
            </Box>

            <Button
              component={Link}
              to="/"
              size="small"
              startIcon={<ArrowBackIcon fontSize="small" />}
              sx={{ alignSelf: "flex-start", color: "primary.main", textTransform: "none", mb: 1 }}
            >
              Back to Meetify
            </Button>

            <Avatar
              sx={{
                m: "0 auto 1rem",
                bgcolor: "primary.main",
                width: 48,
                height: 48,
              }}
            >
              <LockOutlinedIcon />
            </Avatar>

            <Typography variant="h5" component="h1" align="center" gutterBottom sx={{ fontWeight: 700 }}>
              Welcome to Meetify
            </Typography>
            <Typography variant="body2" color="text.secondary" align="center" sx={{ mb: 2 }}>
              Sign in to join meetings or create an account.
            </Typography>

            <Box
              sx={{
                display: "flex",
                gap: 1,
                mb: 2,
                p: 0.5,
                bgcolor: "action.hover",
                borderRadius: 2,
              }}
            >
              <Button
                fullWidth
                variant={formState === 0 ? "contained" : "text"}
                color={formState === 0 ? "primary" : "inherit"}
                onClick={() => setFormState(0)}
              >
                Sign in
              </Button>
              <Button
                fullWidth
                variant={formState === 1 ? "contained" : "text"}
                color={formState === 1 ? "primary" : "inherit"}
                onClick={() => setFormState(1)}
              >
                Sign up
              </Button>
            </Box>

            <Box component="form" onKeyDown={handleFormKeyDown} sx={{ width: "100%" }}>
              {formState === 1 && (
                <>
                  <TextField
                    fullWidth
                    label="Full name"
                    margin="normal"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                  />
                  <TextField
                    fullWidth
                    label="Email address (optional)"
                    type="email"
                    margin="normal"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                  />
                </>
              )}

              <TextField
                fullWidth
                label="Username"
                margin="normal"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
              />

              <TextField
                fullWidth
                label="Password"
                type="password"
                margin="normal"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={formState === 0 ? "current-password" : "new-password"}
              />

              {error && (
                <Typography variant="body2" color="error" sx={{ mt: 1 }}>
                  {error}
                </Typography>
              )}

              <Button
                fullWidth
                variant="contained"
                size="large"
                sx={{ mt: 3, minHeight: 48 }}
                onClick={handleAuth}
              >
                {formState === 0 ? "Log in" : "Create account"}
              </Button>
            </Box>
          </Box>
        </Grid>
      </Grid>

      <Snackbar
        open={open}
        autoHideDuration={4000}
        onClose={() => setOpen(false)}
        message={message}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ mb: "calc(16px + env(safe-area-inset-bottom))", maxWidth: "calc(100vw - 32px)" }}
      />
    </>
  );
}
