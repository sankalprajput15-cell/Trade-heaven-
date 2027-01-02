import React, { useState } from 'react';
import { ShieldCheck, Key, Lock, CheckCircle2, AlertCircle, Users, UserCheck, Shield } from 'lucide-react';

export const AdminRolesPermissionsModule: React.FC = () => {
  const [rolePermissions, setRolePermissions] = useState<Record<string, { read: boolean; write: boolean; delete: boolean; admin: boolean }>>({
    ADMIN: { read: true, write: true, delete: true, admin: true },
    SUPPLIER: { read: true, write: true, delete: false, admin: false },
    BUYER: { read: true, write: true, delete: false, admin: false },
    GUEST: { read: true, write: false, delete: false, admin: false }
  });
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const handleToggle = (role: string, perm: 'read' | 'write' | 'delete' | 'admin') => {
    if (role === 'ADMIN' && perm === 'admin') return; // Cannot lock out root admin
    setRolePermissions(prev => ({
      ...prev,
      [role]: {
        ...prev[role],
        [perm]: !prev[role][perm]
      }
    }));
    setSavedToast('Role permissions updated locally.');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans" data-testid="admin-roles-permissions-module">
      <div className="bg-[#0F294D] rounded-2xl p-6 text-white space-y-3 shadow-lg border border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300">
            <Key className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              Roles &amp; Access Permissions Management
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              Configure strict server-side RBAC boundaries for Admin, Supplier, Buyer, and Guest roles.
            </p>
          </div>
        </div>
      </div>

      {savedToast && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{savedToast}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-black text-slate-900">Role Capability Matrix</h3>
          <span className="text-[11px] font-bold text-slate-500 font-mono">Enforced via JWT &amp; API Guards</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black">
                <th className="p-4">Role Name</th>
                <th className="p-4 text-center">Read Access</th>
                <th className="p-4 text-center">Write / Create</th>
                <th className="p-4 text-center">Delete Records</th>
                <th className="p-4 text-center">Admin Privileges</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800 font-medium">
              {Object.entries(rolePermissions).map(([role, perms]) => (
                <tr key={role} className="hover:bg-slate-50/60">
                  <td className="p-4 font-black flex items-center gap-2 text-[#0F294D]">
                    <Shield className="w-4 h-4 text-blue-600" />
                    <span>{role}</span>
                  </td>
                  <td className="p-4 text-center">
                    <input
                      type="checkbox"
                      checked={perms.read}
                      disabled={role === 'ADMIN'}
                      onChange={() => handleToggle(role, 'read')}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                  </td>
                  <td className="p-4 text-center">
                    <input
                      type="checkbox"
                      checked={perms.write}
                      disabled={role === 'ADMIN'}
                      onChange={() => handleToggle(role, 'write')}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                  </td>
                  <td className="p-4 text-center">
                    <input
                      type="checkbox"
                      checked={perms.delete}
                      disabled={role === 'ADMIN'}
                      onChange={() => handleToggle(role, 'delete')}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                  </td>
                  <td className="p-4 text-center">
                    <input
                      type="checkbox"
                      checked={perms.admin}
                      disabled={role === 'ADMIN'}
                      onChange={() => handleToggle(role, 'admin')}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
