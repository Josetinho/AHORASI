import React from 'react';
import { Outlet } from 'react-router-dom';
import SidebarEncargado from './SidebarEncargado';

const Gestion = () => {
  return (
    <div className="">
      <SidebarEncargado />
      <main className="">
        <Outlet />
      </main>
    </div>
  );
};

export default Gestion;
