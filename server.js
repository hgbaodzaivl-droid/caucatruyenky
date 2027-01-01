const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const rateLimit = require('express-rate-limit');
const http = require('http');
const { Server } = require('socket.io');
const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer, { cors: { origin: false }, maxHttpBufferSize: 1e5 });
app.disable('x-powered-by');
app.use(express.json({limit:'256kb'}));
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
if (!process.env.MONGODB_URI || !JWT_SECRET) throw new Error('Thiếu MONGODB_URI hoặc JWT_SECRET trong Environment Variables');

const starter = {g:1000,lv:[1,1,1,1,1,1],own:[0,1,2],team:[0,1,2],open:0,best:[0,0,0,0,0],p:[0,0,0,0,0],mute:0,xp:0,rod:0,shard:0,fish:[],bait:[0,0,0],sel:0,it:[1,1,0],slots:2,mv:[0,1],eq:[0,1],q:[0,0,0,0],sl:[1,1,1,1,1,1,1,1],ex:[0,0,0,0,0,0,0,0],npc:[0,0,0,0,0],pets:[],pet:-1,rods:[0],rd:0,spins:0};
const userSchema = new mongoose.Schema({username:{type:String,unique:true,required:true},passwordHash:{type:String,required:true},state:{type:mongoose.Schema.Types.Mixed,default:starter},updatedAt:{type:Date,default:Date.now}},{versionKey:false});
const User = mongoose.model('GameUser',userSchema);
const authLimiter=rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:true,legacyHeaders:false,message:{error:'Thử lại sau ít phút.'}});
const validName=s=>typeof s==='string'&&/^[a-zA-Z0-9_]{3,20}$/.test(s);
function tokenFor(user){return jwt.sign({uid:user._id.toString()},JWT_SECRET,{expiresIn:'30d'});}
async function requireAuth(req,res,next){try{const h=req.headers.authorization||'';if(!h.startsWith('Bearer '))return res.status(401).json({error:'Bạn chưa đăng nhập'});const p=jwt.verify(h.slice(7),JWT_SECRET);const u=await User.findById(p.uid);if(!u)return res.status(401).json({error:'Tài khoản không tồn tại'});req.user=u;next();}catch(e){return res.status(401).json({error:'Phiên đăng nhập không hợp lệ'});}}
app.post('/api/register',authLimiter,async(req,res)=>{try{const {username,password}=req.body||{};if(!validName(username))return res.status(400).json({error:'Tên tài khoản 3–20 ký tự, chỉ gồm chữ, số và _'});if(typeof password!=='string'||password.length<8||password.length>72)return res.status(400).json({error:'Mật khẩu phải từ 8 đến 72 ký tự'});const hash=await bcrypt.hash(password,12);const user=await User.create({username:username.toLowerCase(),passwordHash:hash,state:starter});return res.status(201).json({token:tokenFor(user),state:user.state});}catch(e){if(e.code===11000)return res.status(409).json({error:'Tên tài khoản đã có người dùng'});console.error(e);return res.status(500).json({error:'Lỗi máy chủ'});}});
app.post('/api/login',authLimiter,async(req,res)=>{try{const {username,password}=req.body||{};if(typeof username!=='string'||typeof password!=='string')return res.status(400).json({error:'Nhập tên tài khoản và mật khẩu'});const user=await User.findOne({username:username.toLowerCase()});if(!user||!(await bcrypt.compare(password,user.passwordHash)))return res.status(401).json({error:'Sai tên tài khoản hoặc mật khẩu'});return res.json({token:tokenFor(user),state:user.state});}catch(e){console.error(e);return res.status(500).json({error:'Lỗi máy chủ'});}});
app.get('/api/me',requireAuth,(req,res)=>res.json({username:req.user.username,state:req.user.state}));
app.post('/api/save',requireAuth,async(req,res)=>{try{const state=req.body&&req.body.state;if(!state||typeof state!=='object'||Array.isArray(state))return res.status(400).json({error:'Dữ liệu lưu không hợp lệ'});const safe={};for(const k of Object.keys(starter))if(Object.prototype.hasOwnProperty.call(state,k))safe[k]=state[k];await User.updateOne({_id:req.user._id},{$set:{state:safe,updatedAt:new Date()}});res.json({ok:true});}catch(e){console.error(e);res.status(500).json({error:'Không lưu được tiến trình'});}});

// Phòng chơi chung: mã phòng ngẫu nhiên, tối đa 4 người. Trạng thái phòng nằm trong RAM;
// tài khoản và tiến trình cá nhân vẫn được lưu trong MongoDB.
const rooms = new Map();
function roomCode(){let c; do{c=Math.random().toString(36).slice(2,7).toUpperCase()}while(rooms.has(c)); return c;}
io.use(async(socket,next)=>{try{const token=socket.handshake.auth&&socket.handshake.auth.token;if(!token)return next(new Error('Bạn cần đăng nhập'));const p=jwt.verify(token,JWT_SECRET);const u=await User.findById(p.uid).select('_id username');if(!u)return next(new Error('Tài khoản không tồn tại'));socket.user={id:u._id.toString(),username:u.username};next();}catch(e){next(new Error('Phiên đăng nhập không hợp lệ'));}});
io.on('connection',socket=>{
  socket.on('room:create',ack=>{try{if(socket.data.room)leaveRoom(socket);const code=roomCode();rooms.set(code,new Map());joinRoom(socket,code);ack&&ack({ok:true,code,players:roomSnapshot(code),selfId:socket.user.id});}catch(e){ack&&ack({ok:false,error:'Không tạo được phòng'});}});
  socket.on('room:join',(raw,ack)=>{const code=String(raw||'').trim().toUpperCase();if(!/^[A-Z0-9]{5}$/.test(code))return ack&&ack({ok:false,error:'Mã phòng phải có 5 ký tự'});const room=rooms.get(code);if(!room)return ack&&ack({ok:false,error:'Không tìm thấy phòng'});if(room.size>=4&&!room.has(socket.id))return ack&&ack({ok:false,error:'Phòng đã đủ 4 người'});if(socket.data.room)leaveRoom(socket);joinRoom(socket,code);ack&&ack({ok:true,code,players:roomSnapshot(code),selfId:socket.user.id});});
  socket.on('player:move',data=>{const code=socket.data.room,room=rooms.get(code);if(!room||!data||!Number.isFinite(data.x)||!Number.isFinite(data.y))return;const player={id:socket.user.id,username:socket.user.username,x:Math.max(30,Math.min(770,data.x)),y:Math.max(285,Math.min(385,data.y)),team:Array.isArray(data.team)?data.team.slice(0,3).map(v=>Math.max(0,Math.min(7,Number(v)||0))):[0,1,2]};room.set(socket.id,player);socket.to(code).emit('player:update',player);});
  socket.on('room:leave',()=>leaveRoom(socket));socket.on('disconnect',()=>leaveRoom(socket));
});
function roomSnapshot(code){const room=rooms.get(code);return room?[...room.values()]:[];}
function joinRoom(socket,code){socket.join(code);socket.data.room=code;const room=rooms.get(code);room.set(socket.id,{id:socket.user.id,username:socket.user.username,x:150,y:320,team:[0,1,2]});socket.to(code).emit('player:joined',room.get(socket.id));}
function leaveRoom(socket){const code=socket.data.room;if(!code)return;const room=rooms.get(code);if(room){room.delete(socket.id);socket.to(code).emit('player:left',{id:socket.user.id});if(!room.size)rooms.delete(code);}socket.leave(code);delete socket.data.room;}

app.use(express.static(path.join(__dirname,'public'),{extensions:['html']}));
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));
mongoose.connect(process.env.MONGODB_URI).then(()=>{httpServer.listen(PORT,()=>console.log('Thuy Quai Ky server listening on '+PORT));}).catch(e=>{console.error('MongoDB connection failed',e);process.exit(1);});
