import React from "react";
import { Route, Routes } from "react-router-dom";

import UserLogin from "./pages/UserLogin";
import UserSignup from "./pages/UserSignup";
import Captainlogin from "./pages/Captainlogin";
import CaptainSignup from "./pages/CaptainSignup";
import CaptainHome from "./pages/CaptainHome";
import Start from "./pages/start";
import Home from "./pages/Home";
import UserProtectWrapper from "./pages/UserProtectWrapper";
import UserLogout  from "./pages/UserLogout";
import CaptainProtectWrapper from "./pages/CaptainProtectWrapper";
import Riding from "./pages/Riding";
import CaptainRiding from "./pages/CaptainRiding";
import CaptainLogout from "./pages/CaptainLogout";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminLayout from "./pages/admin/AdminLayout";
import AdminOverview from "./pages/admin/AdminOverview";
import AdminRides from "./pages/admin/AdminRides";
import AdminCaptains from "./pages/admin/AdminCaptains";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminProfile from "./pages/admin/AdminProfile";


const App = () => {
  return (
    <div>
      <Routes>
          <Route path='/admin/login' element={<AdminLogin />} />
          <Route path='/admin' element={<AdminLayout />}>
            <Route index element={<AdminOverview />} />
            <Route path='rides' element={<AdminRides />} />
            <Route path='captains' element={<AdminCaptains />} />
            <Route path='users' element={<AdminUsers />} />
            <Route path='profile' element={<AdminProfile />} />
          </Route>
        <Route path='/' element={<Start />} />
          <Route path='/login' element={<UserLogin />} />
          <Route path='/signup' element={<UserSignup />} />
          <Route path='/logout' element={<UserLogout />} />
          <Route path='/captain-login' element={<Captainlogin />} />
          <Route path='/captain-signup' element={<CaptainSignup />} />
          <Route path='/captain-logout' element={<CaptainLogout />} />
          
          <Route path='/riding' element={<Riding />} />
          <Route path='/captain-riding' element={<CaptainRiding />} />
          
          <Route path='/home' element={
            <UserProtectWrapper>
              <Home /> 
            </UserProtectWrapper>
          } />

          <Route path='/user/logout' element={  
            <UserProtectWrapper>
              <UserLogout/>
            </UserProtectWrapper>
          } />

          <Route path='/captain-home' element={
            <CaptainProtectWrapper>
              <CaptainHome />
            </CaptainProtectWrapper>
          } />

      </Routes>
    </div>
  )
}

export default App;