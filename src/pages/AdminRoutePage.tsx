import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from './admin/AdminLayout.js';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';

export const AdminRoutePage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-4 text-left">
      <PageMeta
        title="Admin Control Center"
        description="Platform governance, restaurant catalog deduplication, user management, and audit logs."
        noindex
      />

      <Breadcrumbs
        items={[
          { label: 'Admin Control Center', current: true }
        ]}
      />

      <AdminLayout onNavigateTab={(tab) => {
        if (tab === 'discovery') navigate('/explore');
        else if (tab === 'landing') navigate('/');
        else navigate(`/${tab}`);
      }} />
    </div>
  );
};
