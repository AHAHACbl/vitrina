"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Copy,
  Link2,
  Mail,
  RefreshCw,
  Shield,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import {
  formatDateRu,
  PLANS,
  type PlanCode,
  type StoreMemberRole,
} from "@vitrina/shared";
import { ApiError, apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Modal,
  PageLoader,
  Select,
  StatCard,
  useToast,
  type BadgeVariant,
} from "@/components/ui";

// ============================================================================
// Types matching apps/api/src/modules/stores/routes.ts
// ============================================================================

type AssignableRole = "admin" | "manager" | "fulfillment" | "analyst";

interface StaffMemberItem {
  id: string;
  storeId: string;
  userId: string;
  role: StoreMemberRole;
  permissions: string[];
  createdAt: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    phone: string | null;
    lastLoginAt: string | null;
    isActive: boolean;
  };
}

interface StaffInvitationItem {
  id: string;
  storeId: string;
  email: string;
  role: StoreMemberRole;
  status: "pending" | "accepted" | "expired" | "revoked";
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
}

interface StaffListResponse {
  members: StaffMemberItem[];
  invitations: StaffInvitationItem[];
  quota: {
    used: number;
    limit: number;
    planCode: PlanCode;
  };
}

interface CreateInviteResponse {
  invitation: StaffInvitationItem | null;
  token: string;
  inviteUrl: string;
}

// ============================================================================
// Role Metadata (Russian RBAC descriptions)
// ============================================================================

const ROLE_META: Readonly<
  Record<
    StoreMemberRole,
    { label: string; description: string; variant: BadgeVariant }
  >
> = {
  owner: {
    label: "Владелец",
    description:
      "Полный доступ ко всем разделам, биллингу, реквизитам и удалению сотрудников.",
    variant: "brand",
  },
  admin: {
    label: "Администратор",
    description:
      "Управление каталогом, заказами, доставкой, оплатой, настройками и командой.",
    variant: "info",
  },
  manager: {
    label: "Менеджер",
    description:
      "Работа с товарами, импортом Ozon/WB, заказами, контентом и клиентами.",
    variant: "success",
  },
  fulfillment: {
    label: "Сборка и доставка",
    description:
      "Обработка заказов, печать этикеток 100×150 мм и передача отправлений в ПВЗ.",
    variant: "warning",
  },
  analyst: {
    label: "Аналитик",
    description:
      "Просмотр отчётов, заказов, чеков и журнала аудита (только чтение).",
    variant: "default",
  },
};

const ASSIGNABLE_ROLE_OPTIONS: readonly {
  value: AssignableRole;
  label: string;
}[] = [
  { value: "admin", label: "Администратор — полный доступ к настройкам" },
  { value: "manager", label: "Менеджер — каталог, заказы, клиенты, контент" },
  { value: "fulfillment", label: "Сборка и доставка — заказы и отправления" },
  { value: "analyst", label: "Аналитик — аналитика и журнал аудита" },
];

function getInviteStatusMeta(inv: StaffInvitationItem): {
  label: string;
  variant: BadgeVariant;
  isActivePending: boolean;
} {
  const expired =
    inv.status === "pending" && new Date(inv.expiresAt).getTime() <= Date.now();
  if (expired || inv.status === "expired") {
    return { label: "Истекло", variant: "default", isActivePending: false };
  }
  switch (inv.status) {
    case "pending":
      return {
        label: "Ожидает принятия",
        variant: "warning",
        isActivePending: true,
      };
    case "accepted":
      return { label: "Принято", variant: "success", isActivePending: false };
    case "revoked":
      return { label: "Отозвано", variant: "danger", isActivePending: false };
  }
}

// ============================================================================
// Page Component
// ============================================================================

export default function AdminStaffPage() {
  const { activeStore, user, loading: authLoading } = useAuth();
  const toast = useToast();
  const storeId = activeStore?.id ?? null;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [members, setMembers] = useState<StaffMemberItem[]>([]);
  const [invitations, setInvitations] = useState<StaffInvitationItem[]>([]);
  const [quota, setQuota] = useState<{
    used: number;
    limit: number;
    planCode: PlanCode;
  }>({
    used: 1,
    limit: 1,
    planCode: "starter",
  });

  // Track newly generated invitation tokens during session so user can copy links
  const [createdLinksById, setCreatedLinksById] = useState<
    Record<string, string>
  >({});
  const [latestCreatedLink, setLatestCreatedLink] = useState<{
    email: string;
    url: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Invite Modal
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<AssignableRole>("manager");
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);

  // Busy states
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null);
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);
  const [revokingInviteId, setRevokingInviteId] = useState<string | null>(null);

  const canManageStaff =
    activeStore?.membershipRole === "owner" ||
    activeStore?.membershipRole === "admin" ||
    activeStore?.membershipRole === "super_admin";

  const loadStaff = useCallback(
    async (silent = false) => {
      if (!storeId) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await apiGet<StaffListResponse>(
          `/api/stores/${storeId}/staff`,
        );
        setMembers(res.members);
        setInvitations(res.invitations);
        setQuota(res.quota);
      } catch (err) {
        toast.error(
          "Ошибка загрузки команды",
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить сотрудников.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [storeId, toast],
  );

  useEffect(() => {
    if (storeId) {
      void loadStaff(false);
    }
  }, [storeId, loadStaff]);

  async function copyToClipboard(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(
        "Ссылка скопирована",
        "Отправьте её сотруднику в Telegram или по почте.",
      );
      window.setTimeout(() => setCopiedKey(null), 2500);
    } catch {
      toast.error(
        "Не удалось скопировать",
        "Скопируйте ссылку вручную из поля.",
      );
    }
  }

  async function handleInviteSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!storeId) return;
    setQuotaError(null);
    setInviteSubmitting(true);

    try {
      const res = await apiPost<CreateInviteResponse>(
        `/api/stores/${storeId}/staff/invite`,
        {
          email: inviteEmail.trim().toLowerCase(),
          role: inviteRole,
        },
      );

      const fullLink = `${window.location.origin}/invitations/${res.token}`;
      if (res.invitation?.id) {
        setCreatedLinksById((prev) => ({
          ...prev,
          [res.invitation!.id]: fullLink,
        }));
      }
      setLatestCreatedLink({
        email: inviteEmail.trim().toLowerCase(),
        url: fullLink,
      });
      setInviteEmail("");
      setInviteRole("manager");
      setInviteOpen(false);
      toast.success(
        "Приглашение создано",
        "Скопируйте персональную ссылку и передайте сотруднику.",
      );
      await loadStaff(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        setQuotaError(err.message);
      } else {
        toast.error(
          "Не удалось пригласить сотрудника",
          err instanceof ApiError
            ? err.message
            : "Проверьте e-mail и попробуйте снова.",
        );
      }
    } finally {
      setInviteSubmitting(false);
    }
  }

  async function handleRoleChange(
    member: StaffMemberItem,
    nextRole: AssignableRole,
  ) {
    if (!storeId || member.role === nextRole) return;
    setUpdatingMemberId(member.id);
    try {
      await apiPatch(`/api/stores/${storeId}/staff/${member.id}`, {
        role: nextRole,
      });
      toast.success(
        "Роль обновлена",
        `${member.user.fullName}: ${ROLE_META[nextRole].label}`,
      );
      await loadStaff(true);
    } catch (err) {
      toast.error(
        "Не удалось изменить роль",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setUpdatingMemberId(null);
    }
  }

  async function handleRemoveMember(member: StaffMemberItem) {
    if (!storeId) return;
    setRemovingMemberId(member.id);
    try {
      await apiDelete(`/api/stores/${storeId}/staff/${member.id}`);
      toast.info(
        "Сотрудник удалён из команды",
        `Доступ для ${member.user.email} отозван.`,
      );
      await loadStaff(true);
    } catch (err) {
      toast.error(
        "Не удалось удалить сотрудника",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setRemovingMemberId(null);
    }
  }

  async function handleRevokeInvitation(inv: StaffInvitationItem) {
    if (!storeId) return;
    setRevokingInviteId(inv.id);
    try {
      await apiDelete(`/api/stores/${storeId}/staff/invitations/${inv.id}`);
      toast.info(
        "Приглашение отозвано",
        `Ссылка для ${inv.email} больше не действительна.`,
      );
      await loadStaff(true);
    } catch (err) {
      toast.error(
        "Не удалось отозвать приглашение",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setRevokingInviteId(null);
    }
  }

  const pendingInvitationsCount = useMemo(
    () =>
      invitations.filter((i) => getInviteStatusMeta(i).isActivePending).length,
    [invitations],
  );

  if (authLoading || loading) {
    return <PageLoader label="Загрузка команды и прав доступа..." />;
  }

  if (!activeStore) {
    return (
      <EmptyState
        icon={<Users className="h-6 w-6" />}
        title="Магазин не выбран"
        description="Выберите магазин для управления сотрудниками и ролями."
      />
    );
  }

  const planMeta = PLANS[quota.planCode];
  const isAtQuotaLimit = quota.used >= quota.limit;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="desk-heading">Команда</h1>
          <p className="desk-lede">
            Пригласите сотрудников и выберите, к каким разделам у них будет
            доступ.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            loading={refreshing}
            onClick={() => void loadStaff(true)}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Обновить
          </Button>
          {canManageStaff ? (
            <Button
              size="sm"
              onClick={() => {
                setQuotaError(null);
                setInviteOpen(true);
              }}
              leftIcon={<UserPlus className="h-4 w-4" />}
            >
              Пригласить сотрудника
            </Button>
          ) : null}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Участников в команде"
          value={members.length}
          subtitle="Активные учётные записи с доступом к магазину"
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          title="Активных приглашений"
          value={pendingInvitationsCount}
          subtitle="Срок действия каждой ссылки — 7 дней"
          icon={<Mail className="h-4 w-4" />}
        />
        <StatCard
          title="Лимит по тарифу"
          value={`${quota.used} / ${quota.limit}`}
          subtitle={`Тариф «${planMeta.name}» · учитываются сотрудники и приглашения`}
          delta={isAtQuotaLimit ? "Лимит достигнут" : "Есть места"}
          deltaType={isAtQuotaLimit ? "negative" : "positive"}
          icon={<Shield className="h-4 w-4" />}
        />
      </div>

      {/* Quota Warning Banner */}
      {isAtQuotaLimit ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900">
              <p className="font-semibold">
                Достигнут лимит сотрудников на тарифе «{planMeta.name}» (
                {quota.used} из {quota.limit})
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Повысьте тариф до «Базовый» (до 3), «Рост» (до 10) или «Бизнес»
                (до 50 сотрудников), чтобы приглашать новых коллег.
              </p>
            </div>
          </div>
          <Link href="/admin/billing" className="shrink-0">
            <Button size="sm" rightIcon={<ArrowUpRight className="h-4 w-4" />}>
              Повысить тариф
            </Button>
          </Link>
        </div>
      ) : null}

      {/* Newly Created Invitation Link Banner */}
      {latestCreatedLink ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-5 space-y-3 animate-fade-in">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
              <Link2 className="h-4 w-4 text-emerald-600" />
              Персональная ссылка-приглашение для {latestCreatedLink.email}
            </div>
            <button
              type="button"
              onClick={() => setLatestCreatedLink(null)}
              className="text-emerald-600 hover:text-emerald-800 text-xs font-medium"
            >
              Скрыть
            </button>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              readOnly
              value={latestCreatedLink.url}
              className="flex-1 rounded-lg border border-emerald-300 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:outline-none"
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                void copyToClipboard(latestCreatedLink.url, "banner")
              }
              leftIcon={
                copiedKey === "banner" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )
              }
            >
              {copiedKey === "banner" ? "Скопировано" : "Скопировать ссылку"}
            </Button>
          </div>
          <p className="text-xs text-emerald-800">
            Сотрудник должен перейти по этой ссылке и войти (или
            зарегистрироваться) под адресом{" "}
            <strong>{latestCreatedLink.email}</strong>.
          </p>
        </div>
      ) : null}

      {/* Members Table */}
      <Card>
        <CardHeader>
          <CardTitle>Сотрудники магазина ({members.length})</CardTitle>
          <CardDescription>
            Управляйте ролями и доступом участников команды.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3 text-left font-semibold">
                    Сотрудник
                  </th>
                  <th className="px-4 py-3 text-left font-semibold">Роль</th>
                  <th className="px-4 py-3 text-left font-semibold">
                    Последний вход
                  </th>
                  <th className="px-6 py-3 text-right font-semibold">
                    Действия
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {members.map((member) => {
                  const isOwner = member.role === "owner";
                  const isSelf = member.userId === user?.id;
                  const roleInfo = ROLE_META[member.role];
                  const canEditRow =
                    canManageStaff &&
                    !isOwner &&
                    !(
                      member.role === "admin" &&
                      activeStore.membershipRole !== "owner" &&
                      activeStore.membershipRole !== "super_admin"
                    );

                  return (
                    <tr
                      key={member.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 font-display text-sm font-bold text-brand-700">
                            {member.user.fullName.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 flex items-center gap-2">
                              {member.user.fullName}
                              {isSelf ? (
                                <Badge variant="default">Вы</Badge>
                              ) : null}
                            </div>
                            <div className="text-xs text-slate-500">
                              {member.user.email}
                              {member.user.phone
                                ? ` · ${member.user.phone}`
                                : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        {canEditRow ? (
                          <div className="w-56">
                            <Select
                              value={member.role}
                              disabled={updatingMemberId === member.id}
                              onChange={(e) =>
                                void handleRoleChange(
                                  member,
                                  e.target.value as AssignableRole,
                                )
                              }
                              options={[
                                { value: "admin", label: "Администратор" },
                                { value: "manager", label: "Менеджер" },
                                {
                                  value: "fulfillment",
                                  label: "Сборка и доставка",
                                },
                                { value: "analyst", label: "Аналитик" },
                              ]}
                            />
                          </div>
                        ) : (
                          <Badge variant={roleInfo.variant}>
                            {roleInfo.label}
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                        {member.user.lastLoginAt
                          ? formatDateRu(member.user.lastLoginAt, {
                              short: true,
                              withTime: true,
                            })
                          : "Ещё не входил"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        {canEditRow ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            loading={removingMemberId === member.id}
                            onClick={() => void handleRemoveMember(member)}
                            leftIcon={
                              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                            }
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            Удалить
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {isOwner ? "Владелец магазина" : "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Invitations Table */}
      <Card>
        <CardHeader>
          <CardTitle>Приглашения ({invitations.length})</CardTitle>
          <CardDescription>
            История отправленных приглашений и активные ссылки для подключения
            сотрудников.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {invitations.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<UserPlus className="h-6 w-6" />}
                title="Приглашений пока нет"
                description="Нажмите «Пригласить сотрудника», чтобы выдать доступ менеджеру, сборщику или аналитику."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3 text-left font-semibold">
                      E-mail
                    </th>
                    <th className="px-4 py-3 text-left font-semibold">Роль</th>
                    <th className="px-4 py-3 text-left font-semibold">
                      Статус
                    </th>
                    <th className="px-4 py-3 text-left font-semibold">
                      Действует до
                    </th>
                    <th className="px-6 py-3 text-right font-semibold">
                      Действия
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {invitations.map((inv) => {
                    const statusMeta = getInviteStatusMeta(inv);
                    const roleInfo = ROLE_META[inv.role];
                    const sessionLink = createdLinksById[inv.id];
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-4 font-medium text-slate-900">
                          {inv.email}
                        </td>
                        <td className="px-4 py-4">
                          <Badge variant={roleInfo.variant}>
                            {roleInfo.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-4">
                          <Badge variant={statusMeta.variant} dot>
                            {statusMeta.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                          {formatDateRu(inv.expiresAt, {
                            short: true,
                            withTime: true,
                          })}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <div className="flex items-center justify-end gap-2">
                            {sessionLink && statusMeta.isActivePending ? (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  void copyToClipboard(sessionLink, inv.id)
                                }
                                leftIcon={
                                  copiedKey === inv.id ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )
                                }
                              >
                                {copiedKey === inv.id
                                  ? "Скопировано"
                                  : "Копировать ссылку"}
                              </Button>
                            ) : null}
                            {statusMeta.isActivePending && canManageStaff ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                loading={revokingInviteId === inv.id}
                                onClick={() => void handleRevokeInvitation(inv)}
                                leftIcon={
                                  <XCircle className="h-3.5 w-3.5 text-rose-500" />
                                }
                                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                              >
                                Отозвать
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Role Permissions Legend */}
      <Card>
        <CardHeader>
          <CardTitle>Матрица прав доступа (RBAC)</CardTitle>
          <CardDescription>
            Краткое описание возможностей каждой роли в панели управления
            Витрины.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(
              Object.entries(ROLE_META) as [
                StoreMemberRole,
                { label: string; description: string; variant: BadgeVariant },
              ][]
            ).map(([roleKey, info]) => (
              <div
                key={roleKey}
                className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 space-y-1.5"
              >
                <Badge variant={info.variant}>{info.label}</Badge>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {info.description}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Invite Staff Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        size="md"
        title="Пригласить сотрудника в команду"
        description="Мы создадим защищённую одноразовую ссылку-приглашение на 7 дней."
        footer={
          <>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>
              Отмена
            </Button>
            <Button
              type="submit"
              form="invite-staff-form"
              loading={inviteSubmitting}
              leftIcon={<UserPlus className="h-4 w-4" />}
            >
              Создать приглашение
            </Button>
          </>
        }
      >
        <form
          id="invite-staff-form"
          onSubmit={handleInviteSubmit}
          className="space-y-4"
        >
          {quotaError ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2.5 text-sm text-amber-900">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    Превышен лимит сотрудников по тарифу
                  </p>
                  <p className="text-xs text-amber-800 mt-1">{quotaError}</p>
                </div>
              </div>
              <Link href="/admin/billing" className="inline-block">
                <Button
                  size="sm"
                  variant="primary"
                  rightIcon={<ArrowUpRight className="h-4 w-4" />}
                >
                  Перейти к тарифам и повысить план
                </Button>
              </Link>
            </div>
          ) : null}

          <Input
            label="Электронная почта сотрудника"
            type="email"
            required
            placeholder="manager@brand.ru"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            leftAddon={<Mail className="h-4 w-4" />}
            hint="Сотруднику понадобится войти в Витрину именно с этим e-mail."
          />

          <Select
            label="Роль в магазине"
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as AssignableRole)}
            options={ASSIGNABLE_ROLE_OPTIONS}
          />

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <strong className="text-slate-800">
              Права роли «{ROLE_META[inviteRole].label}»:
            </strong>{" "}
            {ROLE_META[inviteRole].description}
          </div>
        </form>
      </Modal>
    </div>
  );
}
