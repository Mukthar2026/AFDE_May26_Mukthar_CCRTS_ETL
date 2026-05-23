import React from 'react';
import Sidebar from './Sidebar';
import './Layout.css';

export default function Layout({ children }) {
  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        <div className="content-inner fade-in">
          {children}
        </div>
      </main>
    </div>
  );
}
