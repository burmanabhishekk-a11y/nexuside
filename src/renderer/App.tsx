import React from 'react';
import { MainLayout } from './components/Layout/MainLayout';
import { Toaster } from 'sonner';



export default function App() {
  return (
    <>
      <MainLayout />
      <Toaster
        position="bottom-right"
        theme="dark"
        toastOptions={{
          style: {
            background: '#161b22',
            border: '1px solid #30363d',
            color: '#e6edf3',
            fontFamily: 'Inter, system-ui, sans-serif',
          },
        }}
      />
    </>
  );
}
