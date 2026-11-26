/**
 * The notifications inbox, as a bottom sheet.
 *
 * Lived inline in the feed screen until the app's home moved to Today; it now
 * opens from the bell in Today's header. It reads the inbox straight from
 * socialStore, so the screen hosting it only owns whether it is open.
 *
 * Opening it marks nothing read, so what is new stays highlighted. A row is
 * marked read when tapped; "Mark all read" in the header clears the rest.
 *
 * Above the inbox, "Upcoming" lists the next task reminders this phone has
 * scheduled. They are phone notifications, not inbox rows, so without this
 * nothing in the app shows they exist, and Expo Go never shows them at all.
 */
import { useMemo } from 'react';
import { View, Text, Pressable, FlatList, ActivityIndicator, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useShallow } from 'zustand/react/shallow';
import { useSocialStore } from '../../stores/socialStore';
import { useTheme } from '../../hooks/useTheme';
import { timeAgo } from '../../lib/timeAgo';
import { taskRemindersToSchedule, upcomingLabel } from '../../lib/taskReminders';
import { useTaskReminderInput } from '../../hooks/useTaskReminders';
import { isExpoGo } from '../../services/notifications';

/** How many upcoming reminders the sheet lists. */
const UPCOMING_SHOWN = 5;

export function NotificationsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const Colors = useTheme();
  const inbox = useSocialStore(
    useShallow((s) => ({
      notifications: s.notifications,
      notificationsCursor: s.notificationsCursor,
      isLoadingMoreNotifications: s.isLoadingMoreNotifications,
      fetchMoreNotifications: s.fetchMoreNotifications,
      unreadCount: s.unreadCount,
      markNotificationRead: s.markNotificationRead,
      markNotificationsRead: s.markNotificationsRead,
    })),
  );

  const reminderInput = useTaskReminderInput();
  const upcoming = useMemo(
    () => (visible && reminderInput
      ? taskRemindersToSchedule({ ...reminderInput, now: new Date() }).slice(0, UPCOMING_SHOWN)
      : []),
    [visible, reminderInput],
  );

  const upcomingSection = upcoming.length > 0 ? (
    <View style={{ paddingHorizontal: 20, paddingBottom: 8 }}>
      <Text style={{ color: Colors.subtext, fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 6 }}>UPCOMING</Text>
      {upcoming.map((r) => {
        const when = upcomingLabel(r.fireAt, new Date());
        return (
          <View
            key={r.identifier}
            accessible
            accessibilityLabel={`Reminder ${when}: ${r.title}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}
          >
            <Ionicons name="alarm-outline" size={16} color={Colors.subtext} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: Colors.text, fontSize: 13.5 }} numberOfLines={1}>{r.title}</Text>
              <Text style={{ color: Colors.subtext, fontSize: 11, marginTop: 2 }}>{when}</Text>
            </View>
          </View>
        );
      })}
      {isExpoGo && (
        <Text style={{ color: Colors.subtext, fontSize: 11, marginTop: 4 }}>
          Expo Go can't show phone notifications. These fire on an installed build.
        </Text>
      )}
      <View style={{ height: 0.5, backgroundColor: Colors.BORDER_SOFT, marginTop: 8 }} />
    </View>
  ) : null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#00000080', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '70%' }}>
          <View style={{ alignItems: 'center', paddingTop: 10, paddingBottom: 4 }}>
            <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: Colors.border }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14 }}>
            <Text accessibilityRole="header" style={{ flex: 1, color: Colors.textBright, fontSize: 18, fontWeight: '700' }}>
              Notifications
            </Text>
            {inbox.unreadCount > 0 && (
              <Pressable
                onPress={inbox.markNotificationsRead}
                accessibilityRole="button"
                accessibilityLabel={`Mark all ${inbox.unreadCount} notifications read`}
                hitSlop={8}
                style={{ marginRight: 16, minHeight: 44, justifyContent: 'center' }}
              >
                <Text style={{ color: Colors.primarySoft, fontSize: 13, fontWeight: '600' }}>Mark all read</Text>
              </Pressable>
            )}
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close notifications" hitSlop={12}>
              <Ionicons name="close" size={22} color={Colors.subtext} />
            </Pressable>
          </View>
          {inbox.notifications.length === 0 ? (
            <View>
            {upcomingSection}
            <View style={{ alignItems: 'center', paddingVertical: 40 }}>
              <Text style={{ color: Colors.subtext, fontSize: 13 }}>No notifications yet</Text>
            </View>
            </View>
          ) : (
            <FlatList
              data={inbox.notifications}
              keyExtractor={(item) => item.id}
              ListHeaderComponent={upcomingSection ?? undefined}
              contentContainerStyle={{ paddingBottom: 32 }}
              // Older pages load as the list nears its end; the cursor is
              // null once the oldest notification is on screen.
              onEndReached={() => { if (inbox.notificationsCursor) inbox.fetchMoreNotifications(); }}
              onEndReachedThreshold={0.5}
              ListFooterComponent={inbox.isLoadingMoreNotifications
                ? <ActivityIndicator color={Colors.primary} style={{ paddingVertical: 16 }} />
                : undefined}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => inbox.markNotificationRead(item.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.isRead ? '' : 'Unread. '}${item.text}, ${timeAgo(item.createdAt)}`}
                  accessibilityHint={item.isRead ? undefined : 'Marks it read'}
                  style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: Colors.BORDER_SOFT }}
                >
                  <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 5, backgroundColor: item.isRead ? 'transparent' : Colors.primary }} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: item.isRead ? Colors.subtext : Colors.textBright, fontSize: 14, fontWeight: item.isRead ? '400' : '600' }}>
                      {item.text}
                    </Text>
                    <Text style={{ color: Colors.subtext, fontSize: 11, marginTop: 4 }}>{timeAgo(item.createdAt)}</Text>
                  </View>
                </Pressable>
              )}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}
