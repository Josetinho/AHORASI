# Diff Details

Date : 2025-09-02 08:24:49

Directory d:\\EMI_GETION_I-2025\\MARCO PRACTICO\\PDG\\frontend

Total : 78 files,  24671 codes, 2 comments, 326 blanks, all 24999 lines

[Summary](results.md) / [Details](details.md) / [Diff Summary](diff.md) / Diff Details

## Files
| filename | language | code | comment | blank | total |
| :--- | :--- | ---: | ---: | ---: | ---: |
| [backend/.env](/backend/.env) | Properties | -2 | 0 | 0 | -2 |
| [backend/config/db.js](/backend/config/db.js) | JavaScript | -16 | 0 | -4 | -20 |
| [backend/controllers/authController.js](/backend/controllers/authController.js) | JavaScript | -29 | -3 | -6 | -38 |
| [backend/controllers/catalogoController.js](/backend/controllers/catalogoController.js) | JavaScript | -40 | -2 | -7 | -49 |
| [backend/controllers/fletadoController.js](/backend/controllers/fletadoController.js) | JavaScript | -44 | -1 | -6 | -51 |
| [backend/controllers/reporteController.js](/backend/controllers/reporteController.js) | JavaScript | -32 | -1 | -5 | -38 |
| [backend/controllers/reservaController.js](/backend/controllers/reservaController.js) | JavaScript | -312 | -26 | -45 | -383 |
| [backend/controllers/stockController.js](/backend/controllers/stockController.js) | JavaScript | -127 | -11 | -15 | -153 |
| [backend/controllers/userController.js](/backend/controllers/userController.js) | JavaScript | -86 | -2 | -10 | -98 |
| [backend/firebase-admin-key.json](/backend/firebase-admin-key.json) | JSON | -13 | 0 | -1 | -14 |
| [backend/middlewares/authMiddleware.js](/backend/middlewares/authMiddleware.js) | JavaScript | -28 | -6 | -5 | -39 |
| [backend/models/fletadoModel.js](/backend/models/fletadoModel.js) | JavaScript | -187 | -26 | -29 | -242 |
| [backend/models/pushModel.js](/backend/models/pushModel.js) | JavaScript | -25 | -1 | -5 | -31 |
| [backend/models/reporteModel.js](/backend/models/reporteModel.js) | JavaScript | -303 | -13 | -23 | -339 |
| [backend/models/stockModel.js](/backend/models/stockModel.js) | JavaScript | -125 | -14 | -17 | -156 |
| [backend/models/userModel.js](/backend/models/userModel.js) | JavaScript | -79 | -2 | -21 | -102 |
| [backend/package-lock.json](/backend/package-lock.json) | JSON | -3,847 | 0 | -1 | -3,848 |
| [backend/package.json](/backend/package.json) | JSON | -25 | 0 | -1 | -26 |
| [backend/routes/authRoutes.js](/backend/routes/authRoutes.js) | JavaScript | -6 | -2 | -5 | -13 |
| [backend/routes/catalogoRoutes.js](/backend/routes/catalogoRoutes.js) | JavaScript | -6 | 0 | -3 | -9 |
| [backend/routes/fletadoRoutes.js](/backend/routes/fletadoRoutes.js) | JavaScript | -13 | -4 | -6 | -23 |
| [backend/routes/reporteRoutes.js](/backend/routes/reporteRoutes.js) | JavaScript | -7 | -3 | -4 | -14 |
| [backend/routes/reservaRoutes.js](/backend/routes/reservaRoutes.js) | JavaScript | -20 | -8 | -11 | -39 |
| [backend/routes/stockRoutes.js](/backend/routes/stockRoutes.js) | JavaScript | -25 | -11 | -10 | -46 |
| [backend/routes/userRoutes.js](/backend/routes/userRoutes.js) | JavaScript | -43 | -12 | -15 | -70 |
| [backend/server.js](/backend/server.js) | JavaScript | -29 | -5 | -11 | -45 |
| [backend/services/firebaseAdmin.js](/backend/services/firebaseAdmin.js) | JavaScript | -8 | -2 | -4 | -14 |
| [backend/services/pushService.js](/backend/services/pushService.js) | JavaScript | -18 | -2 | -6 | -26 |
| [frontend/README.md](/frontend/README.md) | Markdown | 38 | 0 | 33 | 71 |
| [frontend/package-lock.json](/frontend/package-lock.json) | JSON | 24,659 | 0 | 1 | 24,660 |
| [frontend/package.json](/frontend/package.json) | JSON | 61 | 0 | 1 | 62 |
| [frontend/public/index.html](/frontend/public/index.html) | HTML | 22 | 3 | 6 | 31 |
| [frontend/public/manifest.json](/frontend/public/manifest.json) | JSON | 35 | 0 | 1 | 36 |
| [frontend/public/models/suit.js](/frontend/public/models/suit.js) | JavaScript | 52 | 9 | 9 | 70 |
| [frontend/public/offline.html](/frontend/public/offline.html) | HTML | 19 | 0 | 1 | 20 |
| [frontend/public/sw\_old.js](/frontend/public/sw_old.js) | JavaScript | 11 | 7 | 5 | 23 |
| [frontend/src/App.css](/frontend/src/App.css) | PostCSS | 328 | 11 | 29 | 368 |
| [frontend/src/App.js](/frontend/src/App.js) | JavaScript | 72 | 3 | 12 | 87 |
| [frontend/src/App.test.js](/frontend/src/App.test.js) | JavaScript | 7 | 0 | 2 | 9 |
| [frontend/src/components/AdminDashboard.js](/frontend/src/components/AdminDashboard.js) | JavaScript | 14 | 0 | 3 | 17 |
| [frontend/src/components/CatalogoCliente.js](/frontend/src/components/CatalogoCliente.js) | JavaScript | 841 | 12 | 59 | 912 |
| [frontend/src/components/CatalogoGridAdmin.js](/frontend/src/components/CatalogoGridAdmin.js) | JavaScript | 273 | 1 | 13 | 287 |
| [frontend/src/components/Gestion.js](/frontend/src/components/Gestion.js) | JavaScript | 14 | 0 | 3 | 17 |
| [frontend/src/components/GestionClientes.js](/frontend/src/components/GestionClientes.js) | JavaScript | 174 | 5 | 17 | 196 |
| [frontend/src/components/GestionFletados.js](/frontend/src/components/GestionFletados.js) | JavaScript | 503 | 9 | 43 | 555 |
| [frontend/src/components/GestionReservasAdmin.js](/frontend/src/components/GestionReservasAdmin.js) | JavaScript | 255 | 4 | 22 | 281 |
| [frontend/src/components/InstallButton.js](/frontend/src/components/InstallButton.js) | JavaScript | 31 | 4 | 6 | 41 |
| [frontend/src/components/ManageStock.js](/frontend/src/components/ManageStock.js) | JavaScript | 266 | 14 | 30 | 310 |
| [frontend/src/components/ManageUsers.js](/frontend/src/components/ManageUsers.js) | JavaScript | 270 | 4 | 22 | 296 |
| [frontend/src/components/MisReservas.js](/frontend/src/components/MisReservas.js) | JavaScript | 99 | 0 | 10 | 109 |
| [frontend/src/components/ModelViewer.js](/frontend/src/components/ModelViewer.js) | JavaScript | 52 | 4 | 4 | 60 |
| [frontend/src/components/PWAStatus.js](/frontend/src/components/PWAStatus.js) | JavaScript | 20 | 0 | 6 | 26 |
| [frontend/src/components/PrivateRoute.js](/frontend/src/components/PrivateRoute.js) | JavaScript | 14 | 0 | 6 | 20 |
| [frontend/src/components/PushClient.js](/frontend/src/components/PushClient.js) | JavaScript | 49 | 6 | 13 | 68 |
| [frontend/src/components/RankingTrajes.js](/frontend/src/components/RankingTrajes.js) | JavaScript | 137 | 0 | 14 | 151 |
| [frontend/src/components/RegisterUser.js](/frontend/src/components/RegisterUser.js) | JavaScript | 69 | 0 | 17 | 86 |
| [frontend/src/components/ReporteFletados.js](/frontend/src/components/ReporteFletados.js) | JavaScript | 63 | 0 | 9 | 72 |
| [frontend/src/components/ReporteIngresos.js](/frontend/src/components/ReporteIngresos.js) | JavaScript | 180 | 1 | 19 | 200 |
| [frontend/src/components/Reports.js](/frontend/src/components/Reports.js) | JavaScript | 34 | 0 | 4 | 38 |
| [frontend/src/components/Sidebar.js](/frontend/src/components/Sidebar.js) | JavaScript | 59 | 3 | 7 | 69 |
| [frontend/src/components/SidebarEncargado.js](/frontend/src/components/SidebarEncargado.js) | JavaScript | 94 | 0 | 10 | 104 |
| [frontend/src/components/Suit3DViewer.js](/frontend/src/components/Suit3DViewer.js) | JavaScript | 139 | 10 | 24 | 173 |
| [frontend/src/components/login.js](/frontend/src/components/login.js) | JavaScript | 171 | 1 | 7 | 179 |
| [frontend/src/components/register.js](/frontend/src/components/register.js) | JavaScript | 199 | 1 | 10 | 210 |
| [frontend/src/context/authContext.js](/frontend/src/context/authContext.js) | JavaScript | 40 | 0 | 9 | 49 |
| [frontend/src/firebase.js](/frontend/src/firebase.js) | JavaScript | 25 | 2 | 9 | 36 |
| [frontend/src/folk.css](/frontend/src/folk.css) | PostCSS | 327 | 11 | 31 | 369 |
| [frontend/src/folklore.css](/frontend/src/folklore.css) | PostCSS | 281 | 9 | 35 | 325 |
| [frontend/src/index.css](/frontend/src/index.css) | PostCSS | 3 | 1 | 4 | 8 |
| [frontend/src/index.js](/frontend/src/index.js) | JavaScript | 12 | 3 | 5 | 20 |
| [frontend/src/install-fab.css](/frontend/src/install-fab.css) | PostCSS | 6 | 0 | 1 | 7 |
| [frontend/src/logo.svg](/frontend/src/logo.svg) | XML | 1 | 0 | 0 | 1 |
| [frontend/src/registerSW.js](/frontend/src/registerSW.js) | JavaScript | 12 | 1 | 4 | 17 |
| [frontend/src/reportWebVitals.js](/frontend/src/reportWebVitals.js) | JavaScript | 12 | 0 | 2 | 14 |
| [frontend/src/services/authService.js](/frontend/src/services/authService.js) | JavaScript | 17 | 0 | 3 | 20 |
| [frontend/src/setupTests.js](/frontend/src/setupTests.js) | JavaScript | 1 | 4 | 1 | 6 |
| [frontend/src/sw-src.js](/frontend/src/sw-src.js) | JavaScript | 96 | 15 | 19 | 130 |
| [frontend/workbox-config.js](/frontend/workbox-config.js) | JavaScript | 9 | 1 | 1 | 11 |

[Summary](results.md) / [Details](details.md) / [Diff Summary](diff.md) / Diff Details