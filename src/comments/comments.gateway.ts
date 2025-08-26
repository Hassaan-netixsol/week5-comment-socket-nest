// src/comments/comments.gateway.ts
import {
  WebSocketGateway,
  SubscribeMessage,
  MessageBody,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';

import { Comment, Notification } from '../common/types';
@Injectable()
@WebSocketGateway({ cors: true })
export class CommentsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private comments: Comment[] = [];
  private notificationsByUser: Record<string, Notification[]> = {};
  // map userId => set of socketIds
  private socketIdToUserId = new Map<string, string>();
  private userIdToSocketIds = new Map<string, Set<string>>();
  private idCounter = 1;

  constructor(private authService: AuthService) {}

  /** helper: ensure a Set exists for a user and return it */
  private getSocketSet(userId: string): Set<string> {
    let set = this.userIdToSocketIds.get(userId);
    if (!set) {
      set = new Set<string>();
      this.userIdToSocketIds.set(userId, set);
    }
    return set;
  }

  handleConnection(socket: Socket) {
    const token = socket.handshake.auth?.token;
    const payload = token ? this.authService.verifyToken(token) : null;
    if (!payload || !payload.sub) {
      console.log(`Socket ${socket.id} unauthenticated at connect — disconnecting`);
      // politely inform then disconnect
      socket.emit('error', 'Unauthorized');
      socket.disconnect(true);
      return;
    }

    const userId = String(payload.sub);
    this.socketIdToUserId.set(socket.id, userId);

    // ensure set exists then add socket id
    const s = this.getSocketSet(userId);
    s.add(socket.id);

    // send current comments
    socket.emit('init_comments', this.comments);

    // send missed notifications (unread)
    const notifs = (this.notificationsByUser[userId] || []).filter(n => !n.read);
    if (notifs.length) {
      socket.emit('missed_notifications', notifs);
    }

    console.log(`Socket connected: ${socket.id} => user ${userId}`);
  }

  handleDisconnect(socket: Socket) {
    const sid = socket.id;
    const userId = this.socketIdToUserId.get(sid);
    if (userId) {
      this.socketIdToUserId.delete(sid);
      const set = this.userIdToSocketIds.get(userId);
      if (set) {
        set.delete(sid);
        if (set.size === 0) {
          this.userIdToSocketIds.delete(userId);
        }
      }
    }
    console.log(`Socket disconnected: ${sid} ${userId ? '=> user ' + userId : ''}`);
  }
@SubscribeMessage('add_comment')
async handleAddComment(
  @MessageBody() body: { text?: string },
  @ConnectedSocket() client: Socket,
) {

    try {
      // defensive: ensure client exists
      if (!client || !client.id) {
        console.warn('handleAddComment called with no client or client.id');
        return;
      }

      // ensure body and text
      if (!body || typeof body.text !== 'string' || !body.text.trim()) {
        client.emit('error', 'Invalid comment payload');
        return;
      }

      const sid = client.id;
      const userId = this.socketIdToUserId.get(sid);
      if (!userId) {
        client.emit('error', 'Unauthorized');
        console.warn(`add_comment from unknown socket id ${sid}`);
        return;
      }

      const token = client.handshake.auth?.token;
      const payload = token ? this.authService.verifyToken(token) : null;
      if (!payload) {
        client.emit('error', 'Invalid token');
        console.warn(`add_comment: invalid token for socket ${sid}`);
        return;
      }

      const authorName = payload?.name || payload?.username || 'Unknown';

      const comment: Comment = {
        id: String(this.idCounter++),
        text: body.text.trim(),
        authorId: userId,
        authorName,
        createdAt: new Date().toISOString(),
      };

      this.comments.push(comment);
      console.log(`New comment by user ${userId}: ${comment.text}`);

      // create notifications for other users
      for (const [uid, sockSet] of this.userIdToSocketIds.entries()) {
        if (uid === userId) continue;
        const notif: Notification = {
          id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          toUserId: uid,
          fromUserId: userId,
          message: `${authorName} commented: ${comment.text.slice(0, 80)}`,
          read: false,
          createdAt: new Date().toISOString(),
          meta: { commentId: comment.id },
        };
        if (!this.notificationsByUser[uid]) this.notificationsByUser[uid] = [];
        this.notificationsByUser[uid].push(notif);

        // if user is connected, emit immediately to each of their sockets
        const sockets = this.userIdToSocketIds.get(uid);
        if (sockets && sockets.size > 0) {
          for (const sid of sockets) {
            this.server.to(sid).emit('notification', notif);
          }
        }
      }

      // broadcast the new comment to everyone (including author)
      this.server.emit('new_comment', comment);
    } catch (err) {
      console.error('Error in handleAddComment:', err);
      client.emit('error', 'Server error in add_comment');
    }
  }

  @SubscribeMessage('mark_notification_read')
  handleMarkNotification(@MessageBody() body: { id: string }, socket: Socket) {
    const uid = this.socketIdToUserId.get(socket.id);
    if (!uid) return;
    const list = this.notificationsByUser[uid] || [];
    const n = list.find(x => x.id === body.id);
    if (n) n.read = true;
    socket.emit('notification_marked', { id: body.id });
  }

  // helper used by HTTP controller
  getAllComments() {
    return this.comments;
  }

  createCommentFromHttp(text: string, payload: any) {
    const authorName = payload?.name || payload?.username || 'Unknown';
    const userId = payload.sub as string;
    const comment: Comment = {
      id: String(this.idCounter++),
      text,
      authorId: userId,
      authorName,
      createdAt: new Date().toISOString(),
    };
    this.comments.push(comment);
    console.log(`HTTP comment by ${userId}: ${text}`);
    this.server.emit('new_comment', comment);
    return comment;
  }
}
