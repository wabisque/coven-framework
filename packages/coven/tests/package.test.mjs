// @coven-js/coven: all of Coven an app needs, gathered from the packages it's made of.
import { readFileSync } from "node:fs";

import { check } from "@coven-js/suite/check";

const coven = await import("@coven-js/coven");
const container = await import("@coven-js/container");
const database = await import("@coven-js/database");
const foundation = await import("@coven-js/foundation");
const http = await import("@coven-js/http");
const routing = await import("@coven-js/routing");

const names = Object.keys(coven).sort();
check("its exports: every package's", names.join() == "AccessToken,AccessTokenRepository,AnonymousResourceCollection,Application,ArrayBroadcaster,ArrayFailedJobs,ArrayHandler,ArrayQueue,ArraySessionHandler,ArrayStore,ArrayTransport,Auth,AuthManager,AuthServiceProvider,Authenticate,AuthenticationError,AuthorisationError,AuthorisationGate,AuthorisationResponse,BackupServiceProvider,Backups,BelongsTo,BelongsToMany,Blueprint,Broadcast,BroadcastChannel,BroadcastEvent,BroadcastFake,BroadcastManager,BroadcastServer,BroadcastServiceProvider,Cache,CacheManager,CacheRateLimiter,CacheRepository,CacheServiceProvider,CheckAbilities,CheckForAnyAbility,Collection,ColumnDefinition,Command,CommandError,Config,Connection,ConsoleKernel,Container,ContainerError,Cors,Csv,DB,DailyFileHandler,DatabaseChannel,DatabaseFailedJobs,DatabaseManager,DatabaseQueue,DatabaseServiceProvider,DatabaseSessionHandler,DatabaseStore,DatabaseTokenRepository,Dispatcher,EnsureEmailIsVerified,EnsureGuest,ErrorHandler,Event,EventFake,EventServiceProvider,ExistsRule,Expression,Factory,FileHandler,ForeignIdColumnDefinition,ForeignKeyDefinition,FormRequest,Gate,HTTP_HANDLER,HasOneOrMany,Hash,Health,HealthManager,HealthServiceProvider,Heartbeat,HttpError,HttpKernel,Job,JsonResource,Limit,Log,LogBroadcaster,LogFake,LogManager,LogServiceProvider,LogTransport,Logger,Mail,MailChannel,MailFake,MailManager,MailMessage,MailServiceProvider,Mailable,Mailer,Migration,Migrator,MissingValue,Model,ModelNotFoundError,ModelQuery,ModelUserProvider,MultipleRecordsFoundError,Notification,NotificationFake,NotificationInbox,NotificationManager,NotificationServiceProvider,Notifications,NullBroadcaster,Num,Password,PasswordBroker,Pdf,PdfDocument,PendingMail,Phone,Policy,QueryBuilder,QueryError,Queue,QueueFake,QueueManager,QueueServiceProvider,QueuedListener,RateLimiter,RecordsNotFoundError,Request,ResourceCollection,Response,ResponseFactory,Route,RouteDefinition,RouteGroup,Router,RoutingServiceProvider,Rule,Schedule,ScheduleRunner,ScheduleServiceProvider,ScheduledTask,Schema,SchemaBuilder,SecureHeaders,Seeder,SendQueuedMessage,ServiceProvider,Session,SessionGuard,SessionManager,SessionServiceProvider,Sms,SmtpError,SmtpTransport,StartSession,StderrHandler,Str,SyncQueue,ThreadError,Threads,ThrottleRequests,Token,TokenGuard,URL,USER_RESOLVER,UniqueRule,ValidateCsrfToken,ValidateSignature,ValidatedInput,ValidationError,Validator,View,ViewManager,ViewServiceProvider,WebSocketBroadcaster,WebSocketConnection,WebSocketServer,Workbook,Worker,Worksheet,abort,app,auth,bindingKey,config,defineEnv,env,loadChannels,pdf,registerCommands,registerJobs,request,response,route,serve,tableTypes,url,validate,view", names.join());
check("…the same values, not copies", coven.Container === container.Container && coven.Application === foundation.Application && coven.DB === database.DB && coven.Request === http.Request && coven.Route === routing.Route);

// The packages are released together, at one version, each depending on the others at it.
const read = name => JSON.parse(readFileSync(new URL(`../../${name}/package.json`, import.meta.url), "utf8"));
const packages = ["collections", "config", "container", "console", "foundation", "database", "hashing", "http", "routing", "session", "cache", "auth", "mail", "log", "queue", "events", "notifications", "schedule", "support", "websockets", "spreadsheets", "pdf", "health", "backup", "broadcasting", "validation", "testing", "coven"].map(read);
const version = packages[0].version;
check("every package at one version, and depending on the others at it", packages.every(pkg => pkg.version == version && Object.entries(pkg.dependencies ?? {}).every(([name, at]) => !name.startsWith("@coven-js/") || at == version)), packages.map(pkg => `${pkg.name}@${pkg.version}`).join());
check("…on Node 22 or later", packages.every(pkg => pkg.engines.node == ">=22"));
