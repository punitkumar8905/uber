import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
// FIX: remix icons were imported only inside Home, so captain screens rendered empty icon boxes.
import 'remixicon/fonts/remixicon.css'
import App from './App.jsx'
import {BrowserRouter} from "react-router-dom";
import UserContext from './context/UserContext.jsx';
import CaptainContext from "./context/CaptainContext.jsx";
import SocketProvider from './context/SocketContext.jsx';


createRoot(document.getElementById('root')).render(
  <CaptainContext>
    <UserContext>
      <SocketProvider>
        <BrowserRouter>
          
          <App />
          
        </BrowserRouter>
      </SocketProvider>
    </UserContext>
  </CaptainContext>
)


  // <CaptainContext>
  //   <UserContext>
  //     <SocketProvider>
  //       <BrowserRouter>
  //         <App />
  //       </BrowserRouter>
  //     </SocketProvider>
  //   </UserContext>
  // </CaptainContext>