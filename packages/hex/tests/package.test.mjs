// @hex-js/hex: all of Hex an app needs, gathered from the packages it's made of.
import { readFileSync } from "node:fs";

import { check } from "@hex-js/suite/check";

const hex = await import("@hex-js/hex");
const container = await import("@hex-js/container");
const database = await import("@hex-js/database");
const foundation = await import("@hex-js/foundation");
const http = await import("@hex-js/http");
const routing = await import("@hex-js/routing");

const names = Object.keys(hex).sort();
check("its exports: every package's", names.join() == "AnonymousResourceCollection,Application,ArrayBroadcaster,ArrayFailedJobs,ArrayHandler,ArrayQueue,ArraySessionHandler,ArrayStore,ArrayTransport,Auth,AuthManager,AuthServiceProvider,Authenticate,AuthenticationError,AuthorisationError,AuthorisationGate,AuthorisationResponse,BackupServiceProvider,Backups,BelongsTo,BelongsToMany,Blueprint,Broadcast,BroadcastChannel,BroadcastEvent,BroadcastFake,BroadcastManager,BroadcastServer,BroadcastServiceProvider,Cache,CacheManager,CacheRateLimiter,CacheRepository,CacheServiceProvider,Collection,ColumnDefinition,Command,CommandError,Config,Connection,ConsoleKernel,Container,ContainerError,Cors,Csv,DB,DailyFileHandler,DatabaseChannel,DatabaseFailedJobs,DatabaseManager,DatabaseQueue,DatabaseServiceProvider,DatabaseSessionHandler,DatabaseStore,DatabaseTokenRepository,Dispatcher,EnsureEmailIsVerified,EnsureGuest,ErrorHandler,Event,EventFake,EventServiceProvider,Expression,Factory,FileHandler,ForeignIdColumnDefinition,ForeignKeyDefinition,FormRequest,Gate,HTTP_HANDLER,HasOneOrMany,Hash,Health,HealthManager,HealthServiceProvider,Heartbeat,HttpError,HttpKernel,Job,JsonResource,Limit,Log,LogBroadcaster,LogFake,LogManager,LogServiceProvider,LogTransport,Logger,Mail,MailChannel,MailFake,MailManager,MailMessage,MailServiceProvider,Mailable,Mailer,Migration,Migrator,MissingValue,Model,ModelNotFoundError,ModelQuery,ModelUserProvider,MultipleRecordsFoundError,Notification,NotificationFake,NotificationInbox,NotificationManager,NotificationServiceProvider,Notifications,NullBroadcaster,Password,PasswordBroker,Pdf,PdfDocument,PendingMail,Policy,QueryBuilder,QueryError,Queue,QueueFake,QueueManager,QueueServiceProvider,QueuedListener,RateLimiter,RecordsNotFoundError,Request,ResourceCollection,Response,Route,RouteDefinition,RouteGroup,Router,RoutingServiceProvider,Schedule,ScheduleRunner,ScheduleServiceProvider,ScheduledTask,Schema,SchemaBuilder,SecureHeaders,Seeder,SendQueuedMessage,ServiceProvider,Session,SessionGuard,SessionManager,SessionServiceProvider,SmtpError,SmtpTransport,StartSession,StderrHandler,Str,SyncQueue,ThreadError,Threads,ThrottleRequests,URL,USER_RESOLVER,ValidateCsrfToken,ValidateSignature,ValidationError,Validator,WebSocketBroadcaster,WebSocketConnection,WebSocketServer,Workbook,Worker,Worksheet,abort,bindingKey,config,env,loadChannels,registerCommands,registerJobs,serve,tableTypes,validate", names.join());
check("…the same values, not copies", hex.Container === container.Container && hex.Application === foundation.Application && hex.DB === database.DB && hex.Request === http.Request && hex.Route === routing.Route);

// The packages are released together, at one version, each depending on the others at it.
const read = name => JSON.parse(readFileSync(new URL(`../../${name}/package.json`, import.meta.url), "utf8"));
const packages = ["collections", "config", "container", "console", "foundation", "database", "hashing", "http", "routing", "session", "cache", "auth", "mail", "log", "queue", "events", "notifications", "schedule", "support", "websockets", "spreadsheets", "pdf", "health", "backup", "broadcasting", "validation", "testing", "hex"].map(read);
const version = packages[0].version;
check("every package at one version, and depending on the others at it", packages.every(pkg => pkg.version == version && Object.entries(pkg.dependencies ?? {}).every(([name, at]) => !name.startsWith("@hex-js/") || at == version)), packages.map(pkg => `${pkg.name}@${pkg.version}`).join());
check("…on Node 22 or later", packages.every(pkg => pkg.engines.node == ">=22"));
