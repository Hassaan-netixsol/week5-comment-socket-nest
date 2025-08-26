export interface Comment {
  id: string;
  text: string;
  authorId: string;
  authorName: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  toUserId: string;
  fromUserId?: string;
  message: string;
  read: boolean;
  createdAt: string;
  meta?: any;
}

export interface User {
  id: string;
  username: string;
  passwordHash: string;
  name?: string;
}
