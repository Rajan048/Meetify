// import React, { useContext, useEffect, useState } from 'react'
// import { AuthContext } from '../contexts/AuthContext'
// import { useNavigate } from 'react-router-dom';
// import Card from '@mui/material/Card';
// import Box from '@mui/material/Box';
// import CardActions from '@mui/material/CardActions';
// import CardContent from '@mui/material/CardContent';
// import Button from '@mui/material/Button';
// import Typography from '@mui/material/Typography';
// import HomeIcon from '@mui/icons-material/Home';

// import { IconButton } from '@mui/material';
// export default function History() {


//     const { getHistoryOfUser } = useContext(AuthContext);

//     const [meetings, setMeetings] = useState([])


//     const routeTo = useNavigate();

//     useEffect(() => {
//         const fetchHistory = async () => {
//             try {
//                 const history = await getHistoryOfUser();
//                 setMeetings(history);
//             } catch {
//                 // IMPLEMENT SNACKBAR
//             }
//         }

//         fetchHistory();
//     }, [])

//     let formatDate = (dateString) => {

//         const date = new Date(dateString);
//         const day = date.getDate().toString().padStart(2, "0");
//         const month = (date.getMonth() + 1).toString().padStart(2, "0")
//         const year = date.getFullYear();

//         return `${day}/${month}/${year}`

//     }

//     return (
//         <div>

//             <IconButton onClick={() => {
//                 routeTo("/home")
//             }}>
//                 <HomeIcon />
//             </IconButton >
//             {
//                 (meetings.length !== 0) ? meetings.map((e, i) => {
//                     return (

//                         <>


//                             <Card key={i} variant="outlined">


//                                 <CardContent>
//                                     <Typography sx={{ fontSize: 14 }} color="text.secondary" gutterBottom>
//                                         Code: {e.meetingCode}
//                                     </Typography>

//                                     <Typography sx={{ mb: 1.5 }} color="text.secondary">
//                                         Date: {formatDate(e.date)}
//                                     </Typography>

//                                 </CardContent>


//                             </Card>


//                         </>
//                     )
//                 }) : <></>

//             }

//         </div>
//     )
// }


import React, { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../contexts/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import {
    Card,
    CardContent,
    Typography,
    IconButton,
    Box,
} from '@mui/material';
import HomeIcon from '@mui/icons-material/Home';
import QuickStartModal, { QuickStartButton, useQuickStartControl } from '../components/public/QuickStartModal';

export default function History() {

    const { getHistoryOfUser } = useContext(AuthContext);
    const [meetings, setMeetings] = useState([]);
    const navigate = useNavigate();
    const { open: quickStartOpen, openModal: openQuickStart, closeModal: closeQuickStart } = useQuickStartControl();

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                const history = await getHistoryOfUser();
                setMeetings(history);
            } catch (err) {
                console.log(err);
            }
        };

        fetchHistory();
    }, [getHistoryOfUser]);

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString("en-GB"); // DD/MM/YYYY
    };

    const formatTime = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit"
        });
    };

    return (
        <Box
            sx={{
                minHeight: "100vh",
                background: "linear-gradient(180deg, #f0f4fa 0%, #e8eef6 100%)",
                pt: "calc(84px + env(safe-area-inset-top, 0px))",
                px: { xs: 2, sm: 4 },
                pb: "calc(32px + env(safe-area-inset-bottom, 0px))",
            }}
        >

            <Box
                component="header"
                sx={{
                    position: "fixed",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: 72,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    px: { xs: 2, sm: 3 },
                    zIndex: 1000,
                    background: '#0F172A',
                    borderBottom: "1px solid rgba(255,255,255,0.06)",
                    boxShadow: '0 1px 0 rgba(255,255,255,0.06)',
                }}
            >
                <Box
                    component={Link}
                    to="/home"
                    aria-label="Meetify dashboard"
                    sx={{ display: "inline-flex", alignItems: "center" }}
                >
                    <Box
                        component="img"
                        src="/brand-light.svg"
                        alt="Meetify"
                        sx={{ height: { xs: 36, sm: 44 }, cursor: "pointer" }}
                    />
                </Box>

                <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 0.75, sm: 1.25 } }}>
                    <QuickStartButton dark onClick={openQuickStart} />
                    <IconButton
                        sx={{ color: "common.white", minWidth: 44, minHeight: 44 }}
                        onClick={() => navigate("/home")}
                        aria-label="Back to home"
                    >
                        <HomeIcon />
                    </IconButton>
                </Box>
            </Box>

            <Typography variant="h4" component="h1" sx={{ mb: 1, fontWeight: 700, color: "text.primary", fontSize: { xs: "1.75rem", sm: "2.125rem" } }}>
                Recent meetings
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 4, maxWidth: 560 }}>
                Tap a card to rejoin. Your codes are saved when you join from the home screen.
            </Typography>

            {meetings.length === 0 && (
                <Typography sx={{ opacity: 0.85, fontSize: "1.05rem", color: "text.secondary" }}>
                    No meeting history yet. Join a room from Home to see it here.
                </Typography>
            )}

            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))",
                    gap: 2.5,
                }}
            >
                {meetings.map((meeting, i) => (
                    <Card
                        key={i}
                        elevation={0}
                        sx={{
                            borderRadius: 2,
                            border: "1px solid",
                            borderColor: "divider",
                            bgcolor: "background.paper",
                            cursor: "pointer",
                            transition: "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
                            "&:hover": {
                                transform: "translateY(-4px)",
                                boxShadow: "0 16px 40px rgba(26, 35, 50, 0.12)",
                                borderColor: "primary.main",
                            },
                        }}
                        onClick={() => navigate(`/${meeting.meetingCode}`)}
                    >
                        <CardContent sx={{ p: 2.5 }}>
                            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.5 }}>
                                Meeting code
                            </Typography>
                            <Typography variant="h6" sx={{ fontWeight: 700, color: "primary.main", mb: 2 }}>
                                {meeting.meetingCode}
                            </Typography>

                            <Typography variant="body2" color="text.secondary">
                                {formatDate(meeting.date)} · {formatTime(meeting.date)}
                            </Typography>
                        </CardContent>
                    </Card>
                ))}
            </Box>
            <QuickStartModal open={quickStartOpen} onClose={closeQuickStart} />
        </Box>
    );
}
